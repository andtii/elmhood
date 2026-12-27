// A team game on a court, arcade style (AGENTS.md section 45): innebandy, football and ice hockey.
// Pure and tested (team.test.ts): no three.js, no clock of its own. The game server steps it
// (compiled by Velt) and each page runs its own player ahead with it (teamPlay.ts).
//
// The court's frame: x along its length (team 0 attacks +x), y across it, metres from its middle.
// Boards all round with rounded corners, so the ball is never out. A goal stands a little in from
// each end, open to the court, a cage behind. The computer plays everybody no person steers; a
// person steers one of their team at a time: alone on a side the one with the ball when the side has
// it. Seat s plays on side s % 2; who steers whom changes only by that person's own pass or press.
//
// Rules: a match is `seconds` long, the clock runs only while the ball is in play; level after
// it, sudden death for `overtime` seconds, still level then, a draw.

import { bend, CHEER_S, footAim, footCarry, footCheer, footEase, footHelp, footKeeper, footShape, footTempo, kickSpot, LUNGE, LUNGE_V, SETTLE, touchAhead } from './football.ts';
import { atan2, clamp, cos, hyp, sin } from '../../gamekit/src/num.ts';
import type { Pad } from '../../gamekit/src/types.ts';

/** What differs from one game to the next. */
export type TeamRules = {
    len: number; wid: number;          // the court inside the boards (m)
    corner: number;                    // the boards' corners' radius (m)
    goalLine: number;                  // from an end to its goal line (m)
    goalW: number; goalH: number; goalD: number;   // a goal's mouth width, height, the cage's depth
    team: number;                      // players a side
    speed: number; sprint: number;     // running speed, and with a sprint (m/s)
    accel: number;                     // how fast a player gets up to speed (m/s²)
    reach: number;                     // the stick (or foot) in front of the body (m)
    shotMin: number; shotMax: number;  // a tapped shot and a full one (m/s)
    passMax: number;                   // the hardest pass (m/s)
    roll: number;                      // the ball's slowing on the floor (m/s²)
    bounce: number;                    // what the boards give back of the speed across them
    shootFrom: number;                 // the computer shoots from nearer than this (m)
    seconds: number; overtime: number;
    ball: number;                      // the ball's radius (m), a little larger than life, to be seen
    loft: number;                      // how high a full shot goes (1: a floorball's)
    keeperReach: number; keeperSpeed: number;   // how far a keeper gets to a ball (m), how fast across (m/s)
    football?: boolean;
    floorball?: boolean;
    /** on skates (ice hockey): a player let go glides on, slowing by this much (m/s²), and turning
     *  or stopping against the way one goes takes the edges (`accel` × 1.8); on foot when left out */
    glide?: number;
};

/** A sport's rules, whatever court it is played on. */
export type SportRules = Omit<TeamRules, 'len' | 'wid'>;

// How much time the computer gives a lone side on the ball. Both human
// sides (or neither) always play at the normal tempo.
function pressTempo(margin: number): number {
    return clamp(0.9 + margin * 0.1, 0.72, 1.06);
}

export const INNEBANDY: SportRules = {
    floorball: true, corner: 1.5, goalLine: 1.6, goalW: 1.6, goalH: 1.15, goalD: 0.65, team: 3,
    speed: 5.2, sprint: 6.8, accel: 31, reach: 0.55,
    shotMin: 14, shotMax: 26, passMax: 17, roll: 1.05, bounce: 0.83, shootFrom: 7.5,
    seconds: 300, overtime: 120,
    ball: 0.06, loft: 1, keeperReach: 0.55, keeperSpeed: 4.2,
};

export { FOTBOLL, footAim } from './football.ts';

/** Ice hockey on a rink: four skaters a side and a keeper, a puck that slides far and comes off
 *  the boards lively, a goal line well in from the end so the play goes on behind the net. Skates:
 *  a player gets up to speed slowly, keeps it when let go and stops with a hard turn of the edges. */
export const HOCKEY: SportRules = {
    corner: 7, goalLine: 3.6, goalW: 1.83, goalH: 1.22, goalD: 1.0, team: 4,
    speed: 7.8, sprint: 10.6, accel: 11, reach: 0.8,
    shotMin: 18, shotMax: 36, passMax: 24, roll: 0.35, bounce: 0.82, shootFrom: 13,
    seconds: 300, overtime: 120,
    ball: 0.038, loft: 0.75, keeperReach: 0.8, keeperSpeed: 4.6,
    glide: 1.4,
};

/** A player's body (m). */
export const BODY = 0.34;

/** The buttons' bits in a pad: A shoots (held: wound up) or changes player, B passes or tackles. */
export const A = 1, B = 2, SPRINT = 4;

export type Player = {
    x: number; y: number; vx: number; vy: number; face: number;
    team: number; n: number;            // side, shirt number
    charge: number;                    // 0..1 while a shot is wound up, -1 when not
    cool: number;                      // can't take the ball for this long (s)
    stun: number;                      // stumbling after a tackle (s)
    tackleCool: number;
    stamina: number;                   // 0..1, a sprint spends it
    // the computer's mind
    tx: number; ty: number; think: number; wantShot: number; wantPass: boolean; wantTackle: boolean; run: boolean;
    // football: which way it means to play the ball; how long its lunge can still win it, and how long nobody may take it (s)
    aim: number; lunge: number; safe: number;
};

/** `owner`: the player with it (-1 none); `keep`: the side whose keeper holds it (-1
 *  none); `by`: the seat that shot or passed it, until somebody has it (-1 none). */
export type Ball = { x: number; y: number; h: number; vx: number; vy: number; vh: number; owner: number; last: number; keep: number; by: number };

export type Phase = 'face' | 'play' | 'goal' | 'over';

/** What happened in a step, for sounds and the HUD. */
export type TeamEvent = { k: 'shot' | 'pass' | 'take' | 'tackle' | 'save' | 'post' | 'board' | 'goal' | 'whistle' | 'ot' | 'end'; team?: number; who?: number };

/** A goalkeeper: on its goal line, between the posts; `hold` while it has the ball. */
/** The numbers on a side's shirts, by place. */
export const SHIRTS = [10, 7, 23, 4, 18];
export type Keeper = { x: number; y: number; vy: number; hold: number; dive: number; tried: boolean;
    /** football's: until it has read the shot (s, -1: none comes), and how wrong it reads it (m) */
    see: number; miss: number };

export type Match = {
    rules: TeamRules;
    curl: number;
    phase: Phase; wait: number;        // the phase's time left (face, goal)
    clock: number; ot: boolean;
    score: number[];
    p: Player[]; ball: Ball;
    /** which player each seat steers; kept while nobody is there, when the computer plays them too */
    ctl: number[];
    /** whether somebody played each seat in the last step */
    on: boolean[];
    scorer: number;
    events: TeamEvent[];
    /** the goalkeepers, one a side, always the computer's */
    k: Keeper[];
    seed: number;
    prevA: boolean[]; prevB: boolean[];
    /** football: the side that kicks off, how long the ball has been where it is (s), and until a lone
     *  person's steering may change player by itself again (s) */
    kick: number; held: number; swap: number;
    /** football: how well the computer plays for each side (footEase) */
    ease: number[];
};

const FACE_S = 1.3, GOAL_S = 2.6;

function rnd(m: Match): number {
    // mulberry32
    let t = (m.seed = (m.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The goal line's x of the goal team `t` attacks. */
export function goalX(r: TeamRules, t: number): number { return (t === 0 ? 1 : -1) * (r.len / 2 - r.goalLine); }

export function newMatch(rules: TeamRules, seats: number, seed: number = 1): Match {
    const p: Player[] = [];
    const teams: number[] = [0, 1];
    for (const t of teams) {
        for (let i = 0; i < rules.team; i++) {
            p.push({ x: 0, y: 0, vx: 0, vy: 0, face: 0, team: t, n: SHIRTS[i] ?? i + 2, charge: -1, cool: 0, stun: 0, tackleCool: 0, stamina: 1, tx: 0, ty: 0, think: 0, wantShot: 0, wantPass: false, wantTackle: false, run: false, aim: 0, lunge: 0, safe: 0 });
        }
    }
    const m: Match = {
        rules, curl: 0, phase: 'face', wait: FACE_S, clock: rules.seconds, ot: false, score: [0, 0], p,
        ball: { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, owner: -1, last: -1, keep: -1, by: -1 },
        ctl: [], on: [], scorer: -1, events: [], k: [keeper(), keeper()], seed: seed | 0 || 1,
        prevA: [], prevB: [], kick: 0, held: 0, swap: 0, ease: [1, 1],
    };
    for (let s = 0; s < seats; s++) { m.ctl.push(0); m.on.push(false); m.prevA.push(false); m.prevB.push(false); }
    faceOff(m);
    return m;
}

/** Everybody to their places for the drop in the middle. */
function faceOff(m: Match) {
    const r = m.rules;
    for (const pl of m.p) {
        const s = pl.team === 0 ? -1 : 1, i = m.p.indexOf(pl) % r.team;
        const spots: [number, number][] = [[1.1, 0], [r.len * 0.2, r.wid * 0.26], [r.len * 0.2, -r.wid * 0.26], [r.len * 0.32, 0], [r.len * 0.12, r.wid * 0.38]];
        let [x, y] = spots[i] ?? [r.len * 0.25, 0];
        if (r.football) { const k = kickSpot(r, i, pl.team === m.kick); x = k[0]!; y = k[1]!; }
        pl.lunge = 0; pl.safe = 0;
        Object.assign(pl, { x: s * x, y, vx: 0, vy: 0, face: s > 0 ? Math.PI : 0, charge: -1, cool: 0, stun: 0, stamina: 1 });
    }
    Object.assign(m.ball, { x: 0, y: 0, h: 0.6, vx: 0, vy: 0, vh: 0, owner: -1, last: -1, keep: -1, by: -1 });
    for (const t of [0, 1]) Object.assign(m.k[t]!, keeper(), { x: keeperX(r, t) });
    if (r.football) { m.ball.h = 0; m.ball.owner = m.kick * r.team; m.held = 0; }
    m.phase = 'face'; m.wait = FACE_S;
    for (let s = 0; s < m.ctl.length; s++) m.ctl[s] = (s % 2) * r.team + Math.floor(s / 2) % r.team;
}

/** The seat whose person steers player `i`, or -1. */
function seatAt(m: Match, i: number): number {
    for (let s = i < m.rules.team ? 0 : 1; s < m.ctl.length; s += 2) if (m.on[s] && m.ctl[s] === i) return s;
    return -1;
}

/** The seat of the only person on side `t`, or -1 when there are none or more. */
function alone(m: Match, t: number): number {
    let one = -1;
    for (let s = t; s < m.on.length; s += 2) {
        if (!m.on[s]) continue;
        if (one >= 0) return -1;
        one = s;
    }
    return one;
}

function teamOf(m: Match, i: number): number { return i < 0 ? -1 : m.p[i]!.team; }
function stick(r: TeamRules, pl: Player): { x: number; y: number } { return { x: pl.x + cos(pl.face) * r.reach, y: pl.y + sin(pl.face) * r.reach }; }

/** One step of `dt` seconds (1/60), the people's pads by seat. */
export function step(m: Match, pads: (Pad | null)[], dt: number) {
    m.events.length = 0;
    const r = m.rules;
    if (m.phase === 'over') return;
    if (m.phase === 'face' || m.phase === 'goal') {
        m.wait -= dt;
        if (m.phase === 'goal' && r.football) {
            moveBall(m, dt);
            const scored = m.ball.x > 0 ? 0 : 1;
            for (let i = 0; i < m.p.length; i++) {
                const pl = m.p[i]!;
                footCheer(m, i, scored);
                const dx = pl.tx - pl.x, dy = pl.ty - pl.y, d = hyp(dx, dy), k = d < 0.4 ? 0 : 1 / d;
                pl.charge = -1; pl.stun = 0;
                drive(m, pl, dx * k, dy * k, r.speed, dt);
                pl.x += pl.vx * dt; pl.y += pl.vy * dt;
                keepPlayer(r, pl); outOfCages(r, pl);
            }
        } else if (m.phase === 'goal') { moveBall(m, dt); for (const pl of m.p) { pl.vx *= 0.9; pl.vy *= 0.9; pl.x += pl.vx * dt; pl.y += pl.vy * dt; } }
        if (m.wait <= 0) {
            if (m.phase === 'goal') {
                if (m.ot) return end(m);
                faceOff(m);
            } else {
                m.phase = 'play';
                if (!r.football) { m.ball.vx = (rnd(m) - 0.5) * 1.2; m.ball.vy = (rnd(m) - 0.5) * 1.2; }
                // nobody gets to it before it has been played
                else if (m.ball.owner >= 0) m.p[m.ball.owner]!.safe = 1.2;
                m.events.push({ k: 'whistle' });
            }
        }
        if (m.phase !== 'play') return;
    }
    m.clock -= dt;
    if (m.clock <= 0) {
        if (m.score[0] === m.score[1] && !m.ot) {
            m.ot = true; m.clock = r.overtime; m.events.push({ k: 'ot' });
            if (r.football) m.kick = rnd(m) < 0.5 ? 0 : 1;
            faceOff(m);
            return;
        }
        m.clock = 0;
        return end(m);
    }
    let home = 0, away = 0;
    // the people: one who comes to a player somebody else steers by now gets the nearest free one
    for (let s = 0; s < m.ctl.length; s++) {
        const pad = pads[s];
        const here = pad != null;
        if (here && !m.on[s]) {
            m.prevA[s] = false; m.prevB[s] = false;
            const i = m.ctl[s];
            if (seatAt(m, i) >= 0) m.ctl[s] = nearestTo(m, s % 2, m.p[i].x, m.p[i].y, i);
        }
        if (here) { if (s % 2 === 0) home++; else away++; }
        m.on[s] = here;
    }
    for (let s = 0; s < m.ctl.length; s++) {
        const pad = pads[s];
        if (pad != null) person(m, s, pad, dt, false);
    }
    let tempo0 = 0.93, tempo1 = 0.93;
    if (home && !away) tempo1 = pressTempo(m.score[0] - m.score[1]);
    if (away && !home) tempo0 = pressTempo(m.score[1] - m.score[0]);
    if (r.football) {
        m.ease[0] = 1; m.ease[1] = 1;
        const played = m.ot ? r.seconds : r.seconds - m.clock;
        if (home && !away) { m.ease[1] = footEase(m.score[0] - m.score[1], played); m.ease[0] = footHelp(m.score[0] - m.score[1]); tempo1 = footTempo(m.ease[1]!); tempo0 = 0.97; }
        if (away && !home) { m.ease[0] = footEase(m.score[1] - m.score[0], played); m.ease[1] = footHelp(m.score[1] - m.score[0]); tempo0 = footTempo(m.ease[0]!); tempo1 = 0.97; }
        m.held += dt; m.swap = Math.max(0, m.swap - dt);
        if (home + away > 0) followBall(m);
    }
    // the computer
    for (let i = 0; i < m.p.length && home + away < m.p.length; i++) {
        const pl = m.p[i]!;
        if ((home || away) && seatAt(m, i) >= 0) continue;
        pl.think -= dt;
        if (pl.think <= 0) { pl.think = 0.1 + rnd(m) * 0.06; if (r.football) footThink(m, i, m.ease[pl.team]!); else think(m, i); }
        const dx = pl.tx - pl.x, dy = pl.ty - pl.y, d = hyp(dx, dy);
        const want = d < 0.25 ? 0 : Math.min(1, d / 1.2);
        drive(m, pl, d > 0 ? (dx / d) * want : 0, d > 0 ? (dy / d) * want : 0, (pl.run && pl.stamina > 0.3 ? r.sprint : r.speed) * (pl.team === 0 ? tempo0 : tempo1), dt);
        if (m.ball.owner === i) {
            if (pl.wantShot > 0) {
                if (pl.charge < 0) pl.charge = 0;
                chargeShot(r, pl, dt);
                if (pl.charge >= pl.wantShot) { shoot(m, i, pl.charge); pl.wantShot = 0; }
            } else if (pl.wantPass) { pass(m, i, r.football ? pl.aim : pl.face); pl.wantPass = false; }
        } else {
            pl.charge = -1; pl.wantShot = 0;
            if (pl.wantTackle) { if (r.football) lunge(m, i, pl, false); else tackle(m, i); pl.wantTackle = false; }
        }
    }
    // timers, bodies, walls
    for (const pl of m.p) {
        pl.cool = Math.max(0, pl.cool - dt); pl.stun = Math.max(0, pl.stun - dt); pl.tackleCool = Math.max(0, pl.tackleCool - dt);
        pl.safe = Math.max(0, pl.safe - dt);
        pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    }
    for (let i = 0; i < m.p.length; i++) {
        const a = m.p[i]!, min = BODY * 2;
        for (let j = i + 1; j < m.p.length; j++) {
            const b = m.p[j]!, dx = b.x - a.x;
            if (Math.abs(dx) >= min) continue;
            const dy = b.y - a.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < min * min && d2 > 1e-12) {
                const d = Math.sqrt(d2);
                const push = (min - d) / 2, nx = dx / d, ny = dy / d;
                a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
            }
        }
    }
    for (const pl of m.p) { keepPlayer(r, pl); outOfCages(r, pl); }
    // the ball
    const b = m.ball;
    carried(m);
    if (r.football) for (let i = 0; i < m.p.length; i++) {
        const pl = m.p[i]!;
        if (pl.lunge <= 0) continue;
        pl.lunge = Math.max(0, pl.lunge - dt);
        reachFor(m, i);
    }
    keepers(m, dt);
    if (b.owner < 0 && b.keep < 0) {
        moveBall(m, dt);
        if (m.phase !== 'play') return;
        // bodies in its way
        for (let i = 0; i < m.p.length; i++) {
            const pl = m.p[i]!, dx = b.x - pl.x, dy = b.y - pl.y, d2 = dx * dx + dy * dy;
            if (d2 < (BODY + r.ball) * (BODY + r.ball) && d2 > 1e-12 && b.h < 1.4 && i !== b.last) {
                const d = Math.sqrt(d2);
                const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
                if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; b.vx *= 0.5; b.vy *= 0.5; }
                b.x = pl.x + nx * (BODY + r.ball); b.y = pl.y + ny * (BODY + r.ball);
            }
        }
        // taking it
        if (b.h < (r.floorball ? .18 : .45)) {
            let best = -1, bd = r.glide ? .54 : r.football ? .6 : .42;
            for (let i = 0; i < m.p.length; i++) {
                const pl = m.p[i]!;
                if (pl.cool > 0 || pl.stun > 0) continue;
                if (Math.abs(b.x - pl.x) > r.reach + bd || Math.abs(b.y - pl.y) > r.reach + bd) continue;
                const s = stick(r, pl), d = hyp(b.x - s.x, b.y - s.y), rel = hyp(b.vx - pl.vx, b.vy - pl.vy);
                if (d < bd && rel < (b.h === 0 ? (r.glide ? 26 : 20) : 14)) { bd = d; best = i; }
            }
            if (best >= 0) {
                const receiver = m.p[best]!, from = b.last;
                const oneTimer = r.glide && b.last !== best && teamOf(m, b.last) === receiver.team &&
                    b.h === 0 && hyp(b.vx, b.vy) > 5;
                b.owner = best; b.last = best; b.by = -1;
                m.events.push({ k: 'take', team: receiver.team, who: best });
                if (r.football) {
                    m.held = 0; receiver.safe = SETTLE; receiver.lunge = 0;
                    const seat = seatAt(m, best), pad = seat >= 0 ? pads[seat] : null;
                    // a team mate's pass, and the pass button already down: on at the first touch
                    if (pad != null && from >= 0 && from !== best && teamOf(m, from) === receiver.team && m.prevB[seat]) {
                        pass(m, best, hyp(pad.mx, pad.my) > 0.3 ? atan2(pad.my, pad.mx) : receiver.face);
                    }
                }
                if (oneTimer) {
                    const seat = seatAt(m, best);
                    const gx = goalX(r, receiver.team);
                    if (seat >= 0 && m.prevA[seat] && Math.abs(gx - receiver.x) < r.shootFrom &&
                        (gx - receiver.x) * gx > 0) {
                        receiver.face = atan2(-receiver.y, gx - receiver.x);
                        shoot(m, best, .72);
                    }
                }
            }
        }
    }
}

/** The ball goes along on the stick (or at the foot) of whoever has it. */
function carried(m: Match) {
    const r = m.rules, b = m.ball;
    if (b.owner < 0) return;
    const pl = m.p[b.owner]!;
    if (pl.stun > 0) { b.owner = -1; return; }
    const s = stick(r, pl), w = sin(m.clock * 9) * 0.06;
    if (r.football && pl.charge < 0) {
        const on = touchAhead(hyp(pl.vx, pl.vy), m.clock);
        s.x += cos(pl.face) * on; s.y += sin(pl.face) * on;
    }
    if (r.floorball && pl.charge > 0) {
        s.x -= cos(pl.face) * pl.charge * .22;
        s.y -= sin(pl.face) * pl.charge * .22;
    }
    b.x = s.x - sin(pl.face) * w; b.y = s.y + cos(pl.face) * w; b.h = 0;
    b.vx = pl.vx; b.vy = pl.vy; b.vh = 0;
    keepBall(r, b, 0);
    b.vx = pl.vx; b.vy = pl.vy;
}

/** What seat `s`'s person does with the player they steer. `ahead`: on their own page, before the
 *  server's answer: nothing that chance decides. */
function person(m: Match, s: number, pad: Pad, dt: number, ahead: boolean) {
    const r = m.rules, side = s % 2;
    if (m.ball.owner >= 0 && teamOf(m, m.ball.owner) === side && alone(m, side) === s) m.ctl[s] = m.ball.owner;
    const i = m.ctl[s], pl = m.p[i]!;
    const a = (pad.b & A) !== 0, b = (pad.b & B) !== 0;
    const pressA = a && !m.prevA[s], relA = !a && m.prevA[s], pressB = b && !m.prevB[s];
    m.prevA[s] = a; m.prevB[s] = b;
    const len = hyp(pad.mx, pad.my), k = len > 1 ? 1 / len : 1;
    const sprint = (pad.b & SPRINT) !== 0 && pl.stamina > 0.05;
    // Hold the main button without steering to chase and then turn towards
    // goal. As soon as the stick moves it takes over, including during a shot.
    if (a && len < 0.1) {
        const mine = m.ball.owner === i;
        const dx = (mine ? goalX(r, side) : m.ball.x) - pl.x;
        const dy = (mine ? 0 : m.ball.y) - pl.y;
        const distance = Math.max(.5, hyp(dx, dy));
        drive(m, pl, dx / distance, dy / distance, r.speed, dt, true);
    } else if (r.football && len > 0.3 && m.ball.owner < 0 && m.ball.keep < 0 && pl.cool <= 0) {
        // a loose ball close by, about where one runs: the last steps go to it by themselves
        const bx = m.ball.x + m.ball.vx * 0.12 - pl.x, by = m.ball.y + m.ball.vy * 0.12 - pl.y, d = hyp(bx, by);
        let ux = pad.mx * k, uy = pad.my * k;
        const run = hyp(ux, uy);
        if (d > 0.1 && d < 3 && (ux * bx + uy * by) / (d * run) > 0.45) {
            ux = ux * 0.45 + bx / d * run * 0.55; uy = uy * 0.45 + by / d * run * 0.55;
            const u = run / Math.max(0.01, hyp(ux, uy));
            ux *= u; uy *= u;
        }
        drive(m, pl, ux, uy, sprint ? r.sprint : r.speed, dt, true);
    } else drive(m, pl, pad.mx * k, pad.my * k, sprint ? r.sprint : r.speed, dt, true);
    if (m.ball.owner === i) {
        if (a && pl.charge < 0) pl.charge = 0;
        if (pl.charge >= 0 && a) chargeShot(r, pl, dt);
        if (relA && pl.charge >= 0) shoot(m, i, pl.charge, ahead);
        if ((r.floorball ? b : pressB) && (r.football || m.ball.owner === i)) pass(m, i, len > 0.3 ? atan2(pad.my, pad.mx) : pl.face, !r.floorball && sprint);
    } else {
        pl.charge = -1;
        // a team mate's pass on its way: the buttons get ready for it, nobody else is picked
        const coming = r.football && m.ball.owner < 0 && m.ball.last >= 0 && m.ball.last !== i && teamOf(m, m.ball.last) === side;
        if (coming) return;
        if (pressB && r.football) { lunge(m, i, pl, ahead); return; }
        if (pressA && !(m.ball.owner < 0 && (r.glide || hyp(m.ball.x - pl.x, m.ball.y - pl.y) < 3))) m.ctl[s] = nearestTo(m, side, m.ball.x, m.ball.y, i);
        if (pressB && !ahead) tackle(m, i);
    }
}

/** On seat `s`'s own page: moves only their player, and the ball while it is theirs or on its way
 *  from them, by the same rules as `step`. */
export function lead(m: Match, s: number, pad: Pad, dt: number) {
    if (m.phase !== 'play' || !m.on[s]) return;
    const r = m.rules, b = m.ball;
    person(m, s, pad, dt, true);
    const i = m.ctl[s], pl = m.p[i]!;
    pl.stun = Math.max(0, pl.stun - dt);
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    for (let j = 0; j < m.p.length; j++) {
        const o = m.p[j]!, dx = pl.x - o.x, dy = pl.y - o.y, d = hyp(dx, dy), min = BODY * 2;
        if (j !== i && d < min && d > 1e-6) { pl.x += dx / d * (min - d) / 2; pl.y += dy / d * (min - d) / 2; }
    }
    keepPlayer(r, pl); outOfCages(r, pl);
    m.clock -= dt;
    if (b.owner === i) carried(m);
    else if (b.owner < 0 && b.keep < 0 && b.by === s) moveBall(m, dt);
}

/** A lone person's steering goes to whoever is much nearer the ball, when the side hasn't got it. */
function followBall(m: Match) {
    const b = m.ball;
    if (m.swap > 0 || b.keep >= 0) return;
    for (let t = 0; t < 2; t++) {
        const s = alone(m, t);
        if (s < 0 || teamOf(m, b.owner) === t || m.prevA[s] || (b.owner < 0 && b.last >= 0 && teamOf(m, b.last) === t)) continue;
        const i = m.ctl[s], pl = m.p[i]!, x = b.x + b.vx * 0.3, y = b.y + b.vy * 0.3;
        const j = nearestTo(m, t, x, y, i), q = m.p[j]!;
        if (j === i || hyp(pl.x - x, pl.y - y) - hyp(q.x - x, q.y - y) < 4.5) continue;
        m.ctl[s] = j; m.swap = 1.1;
    }
}

/** Football's tackle: a lunge at the ball, that can win it while it lasts. It costs breath, so it can't go on and on. */
function lunge(m: Match, i: number, pl: Player, ahead: boolean) {
    if (pl.stun > 0 || pl.stamina < 0.15 || pl.cool > 0) return;
    if (!ahead && pl.tackleCool > 0) return;
    const b = m.ball, dx = b.x - pl.x, dy = b.y - pl.y, d = hyp(dx, dy);
    if (d < 2.4 && d > 0.05) pl.face = atan2(dy, dx);
    pl.vx += cos(pl.face) * LUNGE_V; pl.vy += sin(pl.face) * LUNGE_V;
    pl.stamina -= 0.13;
    if (ahead) return;
    pl.tackleCool = 0.6; pl.lunge = LUNGE;
    reachFor(m, i);
}

/** Whether a lunge gets a foot to the ball: then it is won, clean. One behind its owner's body can't be reached. */
function reachFor(m: Match, i: number) {
    const r = m.rules, pl = m.p[i]!, b = m.ball, o = b.owner;
    if (o < 0 || m.p[o]!.team === pl.team || m.p[o]!.safe > 0) return;
    const s = stick(r, pl), c = m.p[o]!, own = hyp(b.x - pl.x, b.y - pl.y);
    if (hyp(b.x - s.x, b.y - s.y) > 0.72 || own > 1.12 || own > hyp(c.x - pl.x, c.y - pl.y) + 0.1) return;
    c.cool = 0.7; c.stun = 0.3; c.charge = -1;
    b.owner = i; b.last = i; b.by = -1;
    pl.lunge = 0; pl.safe = SETTLE; m.held = 0;
    m.events.push({ k: 'tackle', team: pl.team, who: i });
}

function end(m: Match) {
    m.phase = 'over';
    m.events.push({ k: 'end' });
}

/** Runs `pl` towards a direction (unit or shorter) at up to `top` m/s. A person's player on skates
 *  (`coast`) glides on when the stick is let go; the computer's skate to their spot and stop there. */
function drive(m: Match, pl: Player, dx: number, dy: number, top: number, dt: number, coast = false) {
    const r = m.rules;
    if (pl.stun > 0) { dx = 0; dy = 0; }
    if (m.ball.owner >= 0 && m.p[m.ball.owner] === pl) top *= 0.9;
    if (pl.charge >= 0) top *= m.rules.football ? 0.78 : 0.55;
    const wx = dx * top, wy = dy * top;
    let ex = wx - pl.vx, ey = wy - pl.vy;
    let most = r.accel * dt;
    if (r.glide !== undefined) {
        // skates: let go, glide on; against the way one goes, the edges bite harder
        if (coast && hyp(dx, dy) < 0.15) { ex = -pl.vx; ey = -pl.vy; most = r.glide * dt; }
        else if (wx * pl.vx + wy * pl.vy < 0) most *= 1.8;
    }
    const e = hyp(ex, ey);
    if (e > most) { ex *= most / e; ey *= most / e; }
    pl.vx += ex; pl.vy += ey;
    const sp = hyp(pl.vx, pl.vy);
    const sprinting = top > r.speed * 1.05 && sp > r.speed * 0.9;
    pl.stamina = clamp(pl.stamina + (sprinting ? -0.45 : 0.22) * dt, 0, 1);
    const want = hyp(dx, dy) > 0.2 ? atan2(dy, dx) : sp > 0.5 ? atan2(pl.vy, pl.vx) : pl.face;
    let d = want - pl.face;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    pl.face += clamp(d, -12 * dt, 12 * dt);
}

/** Where something is and how it moves. */
type Moving = { x: number; y: number; vx: number; vy: number };

function keepPlayer(r: TeamRules, pl: Player) {
    // Inside both straight stretches there can be no contact, even at a corner.
    if (Math.abs(pl.x) < r.len / 2 - r.corner && Math.abs(pl.y) < r.wid / 2 - r.corner) return;
    const o: Moving = { x: pl.x, y: pl.y, vx: pl.vx, vy: pl.vy };
    keepIn(r, o, BODY, 0);
    pl.x = o.x; pl.y = o.y; pl.vx = o.vx; pl.vy = o.vy;
}

function keepBall(r: TeamRules, b: Ball, bounce: number): boolean {
    const o: Moving = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    const hit = keepIn(r, o, r.ball, bounce);
    b.x = o.x; b.y = o.y; b.vx = o.vx; b.vy = o.vy;
    return hit;
}

/** Inside the boards' rounded rectangle, `rad` from them; whether it hit them. (Not a generic over whatever
 *  has these fields: Velt 0.6 compiles those wrong, tools/scripts/veltbounds.test.ts.) */
function keepIn(r: TeamRules, o: Moving, rad: number, bounce: number): boolean {
    const hx = r.len / 2 - rad, hy = r.wid / 2 - rad, c = Math.max(0.01, r.corner - rad);
    let hit = false;
    if (Math.abs(o.x) > hx - c && Math.abs(o.y) > hy - c) {
        const cx = clamp(o.x, -hx + c, hx - c), cy = clamp(o.y, -hy + c, hy - c);
        const dx = o.x - cx, dy = o.y - cy, d = hyp(dx, dy);
        if (d > c) {
            const nx = dx / d, ny = dy / d;
            o.x = cx + nx * c; o.y = cy + ny * c;
            const vn = o.vx * nx + o.vy * ny;
            if (vn > 0) { o.vx -= (1 + bounce) * vn * nx; o.vy -= (1 + bounce) * vn * ny; }
            hit = true;
        }
    } else {
        if (o.x > hx) { o.x = hx; if (o.vx > 0) o.vx = -o.vx * bounce; hit = true; }
        if (o.x < -hx) { o.x = -hx; if (o.vx < 0) o.vx = -o.vx * bounce; hit = true; }
        if (o.y > hy) { o.y = hy; if (o.vy > 0) o.vy = -o.vy * bounce; hit = true; }
        if (o.y < -hy) { o.y = -hy; if (o.vy < 0) o.vy = -o.vy * bounce; hit = true; }
    }
    return hit;
}

/** Players stay out of the goals' cages. */
function outOfCages(r: TeamRules, pl: Player) {
    if (Math.abs(pl.x) < r.len / 2 - r.goalLine - BODY || Math.abs(pl.y) > r.goalW / 2 + BODY) return;
    for (const t of [0, 1]) {
        const gx = goalX(r, t), s = t === 0 ? 1 : -1;
        const x0 = Math.min(gx, gx + s * r.goalD) - BODY, x1 = Math.max(gx, gx + s * r.goalD) + BODY, y1 = r.goalW / 2 + BODY;
        if (pl.x > x0 && pl.x < x1 && Math.abs(pl.y) < y1) {
            const out = [pl.x - x0, x1 - pl.x, y1 - Math.abs(pl.y)];
            const k = out.indexOf(Math.min(...out));
            if (k === 0) pl.x = x0; else if (k === 1) pl.x = x1; else pl.y = Math.sign(pl.y || 1) * y1;
        }
    }
}

function moveBall(m: Match, dt: number) {
    const r = m.rules, b = m.ball;
    const px = b.x;
    if (m.curl !== 0) {
        if (b.h <= 0 || b.last < 0 || b.by < 0) m.curl = 0;
        else b.vy += m.curl * dt;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.h > 0 || b.vh > 0) {
        b.vh -= 9.8 * dt; b.h += b.vh * dt;
        if (b.h <= 0) { b.h = 0; b.vh = Math.abs(b.vh) > 1.2 ? -b.vh * 0.35 : 0; }
    }
    const sp = hyp(b.vx, b.vy);
    if (sp > 0) {
        const slow = (b.h > 0.05 ? 0.15 : r.roll + sp * 0.06) * dt, k = Math.max(0, sp - slow) / sp;
        b.vx *= k; b.vy *= k;
    }
    if (keepBall(r, b, r.bounce) && sp > 2 && m.phase === 'play') m.events.push({ k: 'board' });
    if (Math.abs(b.x) < r.len / 2 - r.goalLine - r.ball - .2) return;
    // the goals: the posts, the cage, and a ball that crosses the line between the posts
    for (const t of [0, 1]) {
        const gx = goalX(r, t), s = t === 0 ? 1 : -1, back = gx + s * r.goalD, hw = r.goalW / 2;
        for (const py of [-hw, hw]) {
            const dx = b.x - gx, dy = b.y - py, d = hyp(dx, dy);
            if (d < r.ball + 0.04 && d > 1e-6 && b.h < r.goalH) {
                const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
                if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; if (m.phase === 'play') m.events.push({ k: 'post' }); }
                b.x = gx + nx * (r.ball + 0.04); b.y = py + ny * (r.ball + 0.04);
            }
        }
        if (r.football && m.phase === 'goal' && m.kick === 1 - t && s * b.x > 0) {
            // caught by the net: neither out through its sides nor back over the line
            const y = hw - r.ball, deep = clamp(s * (b.x - gx), r.ball, r.goalD - r.ball);
            if (Math.abs(b.y) > y) { b.y = Math.sign(b.y) * y; b.vy = 0; }
            if (deep !== s * (b.x - gx)) { b.x = gx + s * deep; b.vx = 0; }
            continue;
        }
        const inside = s * (b.x - gx) > 0 && s * (b.x - back) < 0 && Math.abs(b.y) < hw;
        const wasIn = s * (px - gx) > 0;
        if (inside && !wasIn) {
            if (b.h < r.goalH && m.phase === 'play') {
                m.phase = 'goal'; m.wait = r.football ? CHEER_S : GOAL_S; m.kick = 1 - t;
                m.score[t]++; m.scorer = b.last;
                m.events.push({ k: 'goal', team: t, who: b.last });
                b.vx *= 0.25; b.vy *= 0.25;
            } else if (m.phase === 'play') {
                // over the bar: it drops on the cage's roof and off behind
                b.x = back + s * r.ball; b.vx = s * Math.abs(b.vx) * 0.3;
            }
        } else if (inside && m.phase === 'play') {
            // from behind or the side: the net sends it back out
            const dBack = Math.abs(b.x - back), dSide = hw - Math.abs(b.y);
            if (dBack < dSide) { b.x = back + s * r.ball; b.vx = s * Math.abs(b.vx) * 0.3; }
            else { b.y = Math.sign(b.y || 1) * (hw + r.ball); b.vy = -b.vy * 0.3; }
        } else if (inside) {
            // in the net after a goal: it stays there
            if (s * (b.x - back) > -r.ball) { b.x = back - s * r.ball; b.vx = 0; }
        }
    }
}

/** Assisted shooting angle, also used to point the charge indicator. */
export function shotAngle(x: number, y: number, face: number, gx: number, hw: number): number {
    const toGoal = atan2(-y, gx - x);
    let d = face - toGoal;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    let dir: number;
    if (Math.abs(d) < 1.1) {
        // at the goal: where the stick points, kept inside the posts (a corner when you turn)
        // where the line the player faces along crosses the goal line, kept inside the posts
        const aimY = clamp(y + (sin(face) / cos(face)) * (gx - x), -hw + 0.12, hw - 0.12);
        dir = atan2(aimY - y, gx - x);
    } else dir = face;
    return dir;
}

function chargeShot(r: TeamRules, pl: Player, dt: number) {
    pl.charge = Math.min(1, pl.charge + dt / (r.floorball ? .42 : r.glide ? .58 : .6));
}

function shoot(m: Match, i: number, charge: number, straight: boolean = false) {
    const r = m.rules, pl = m.p[i]!, b = m.ball;
    const gx = goalX(r, pl.team), hw = r.goalW / 2;
    const by = seatAt(m, i);
    let dir = r.football ? (by >= 0 ? footAim(pl.x, pl.y, pl.face, gx, hw, m.k[1 - pl.team]!.y) : pl.aim) : shotAngle(pl.x, pl.y, pl.face, gx, hw);
    const placed = r.football && by >= 0;
    m.curl = placed ? bend(pl.y, charge) : 0;
    if (!straight && by < 0) dir += (rnd(m) - 0.5) * 2 * (0.03 + 0.08 * charge);
    const v = r.shotMin + (r.shotMax - r.shotMin) * charge;
    b.owner = -1; b.last = i; b.by = by;
    b.vx = cos(dir) * v + pl.vx * 0.3; b.vy = sin(dir) * v + pl.vy * 0.3;
    if (placed) {
        // Compensate for half the expected deflection at the goal line.
        const flight = Math.min(0.85, Math.abs(gx - pl.x) / v);
        b.vy = sin(dir) * v - m.curl * flight * 0.5;
    }
    b.h = 0.05; b.vh = r.glide ? .25 + 3.8 * charge : r.floorball ? .35 + charge * 4 : placed ? 1 + charge * 4.7 : (0.6 + charge * (1.2 + (straight ? 0.8 : rnd(m) * 1.6))) * r.loft;
    pl.charge = -1; pl.cool = 0.35; m.held = 0;
    m.events.push({ k: 'shot', team: pl.team, who: i });
}

/** Players are packed by side. The receiving marker and the kick use the same choice. */
export function passTarget(players: readonly { x: number; y: number }[], i: number, want: number): number {
    const pl = players[i]!, count = players.length / 2;
    let best = -1, score = -1e9;
    for (let j = 0; j < players.length; j++) {
        const q = players[j]!;
        if (j === i || (j < count) !== (i < count)) continue;
        const dx = q.x - pl.x, dy = q.y - pl.y, d = hyp(dx, dy);
        let s = cos(atan2(dy, dx) - want) * 3 - d / 8;
        for (let k = i < count ? count : 0; k < (i < count ? players.length : count); k++) {
            const o = players[k]!;
            // an opponent near the line of the pass
            const t = clamp(((o.x - pl.x) * dx + (o.y - pl.y) * dy) / (d * d || 1), 0, 1);
            const ox = pl.x + dx * t - o.x, oy = pl.y + dy * t - o.y;
            if (hyp(ox, oy) < 0.8) s -= 1.5;
        }
        if (s > score) { score = s; best = j; }
    }
    return best;
}

function pass(m: Match, i: number, want: number, special = false) {
    const r = m.rules, pl = m.p[i]!, b = m.ball;
    const best = passTarget(m.p.map((q) => ({ x: q.x, y: q.y })), i, want);
    if (best < 0) return;
    const q = m.p[best]!, d = hyp(q.x - pl.x, q.y - pl.y);
    const bank = special && r.glide !== undefined;
    const through = special && r.football;
    const v = bank ? r.passMax : clamp((r.glide ? 11 : r.floorball ? 9 : 6) + d * 1.1, 7, r.passMax);
    const lead = d / v;
    const run = through ? (pl.team === 0 ? 1 : -1) * 3 : 0;
    const tx = through ? clamp(q.x + q.vx * lead + run, 1 - r.len / 2, r.len / 2 - 1) : q.x + q.vx * lead;
    const ty = q.y + q.vy * lead;
    // Reflect the target across the chosen side, allowing for the speed
    // lost normal to the boards. In the curved ends the rebound stays live.
    const wall = bank ? Math.sign(sin(want) || pl.y || 1) * (r.wid / 2 - r.ball) : 0;
    const dir = bank ? atan2(wall - b.y + (wall - ty) / r.bounce, tx - b.x) : atan2(ty - pl.y, tx - pl.x);
    const by = seatAt(m, i);
    b.owner = -1; b.last = i; b.by = by;
    b.vx = cos(dir) * v; b.vy = sin(dir) * v; b.h = 0; b.vh = 0;
    pl.cool = 0.3; pl.charge = -1; m.held = 0;
    if (by >= 0 && seatAt(m, best) < 0) m.ctl[by] = best;
    m.events.push({ k: 'pass', team: pl.team, who: i });
}

function tackle(m: Match, i: number) {
    const r = m.rules, pl = m.p[i]!, b = m.ball;
    if (pl.tackleCool > 0 || pl.stun > 0) return;
    pl.tackleCool = 0.8;
    const o = b.owner;
    if (o < 0 || m.p[o]!.team === pl.team) return;
    const s = stick(r, pl);
    const distance = hyp(b.x - s.x, b.y - s.y); if (distance > 0.8) return;
    const c = m.p[o]!;
    if (r.glide ? distance < .6 : hyp(b.x - pl.x, b.y - pl.y) < 1) {
        b.owner = -1; b.last = i; b.by = -1;
        b.vx = cos(pl.face) * 3.5 + c.vx * 0.3; b.vy = sin(pl.face) * 3.5 + c.vy * 0.3;
        c.cool = 0.6; c.stun = 0.25; c.charge = -1;
        // on skates a tackle is a check: the one with the puck is sent sliding
        if (r.glide !== undefined) { c.vx += cos(pl.face) * 3; c.vy += sin(pl.face) * 3; c.stun = 0.45; }
        m.events.push({ k: 'tackle', team: pl.team, who: i });
    } else pl.stun = 0.45;
}

/** The player of side `t` nearest a point, by default one nobody steers (`but` when there is none). */
function nearestTo(m: Match, t: number, x: number, y: number, but = -1, includePeople = false): number {
    let best = but, bd = 1e9;
    const first = t * m.rules.team;
    for (let i = first; i < first + m.rules.team; i++) {
        if (i === but || (!includePeople && seatAt(m, i) >= 0)) continue;
        const q = m.p[i]!;
        const d = hyp(q.x - x, q.y - y);
        if (d < bd) { bd = d; best = i; }
    }
    return best;
}

/** Football's computer: who goes for the ball, who runs free, who covers. What each does: football.ts. */
function footThink(m: Match, i: number, ease: number) {
    const r = m.rules, pl = m.p[i]!, b = m.ball, t = pl.team, gx = goalX(r, t), first = t * r.team;
    pl.run = false;
    if (b.owner === i) {
        if (pl.wantShot <= 0) footCarry(m, i, pl, gx, ease, [rnd(m), rnd(m)]);
        return;
    }
    const side = b.keep >= 0 ? (b.keep === t ? 1 : -1) : b.owner < 0 ? 0 : teamOf(m, b.owner) === t ? 1 : -1;
    // one goes for a ball that isn't ours: the nearest nobody steers
    let hunter = -1;
    const x = b.x + b.vx * 0.35, y = b.y + b.vy * 0.35;
    if (side <= 0 && b.keep < 0) {
        hunter = nearestTo(m, t, x, y);
        if (hunter === i) {
            if (side === 0) { pl.tx = x; pl.ty = y; pl.run = true; return; }
            // goal side of the one with it, and in for the ball now and then
            const gd = Math.max(0.1, hyp(-gx - b.x, b.y)), off = 0.55 + 0.7 * (1 - ease);
            pl.tx = b.x + (-gx - b.x) / gd * off; pl.ty = b.y - b.y / gd * off; pl.run = ease > 0.5;
            if (hyp(b.x - pl.x, b.y - pl.y) < 1.5 && rnd(m) < 0.05 + 0.24 * ease) pl.wantTackle = true;
            return;
        }
    }
    let order = 0;
    for (let j = first; j < i; j++) if (j !== hunter && j !== b.owner && seatAt(m, j) < 0) order++;
    footShape(m, pl, gx, order, side);
}

/** The computer decides where `i` goes and what it does, a few times a second. */
function think(m: Match, i: number) {
    const r = m.rules, pl = m.p[i]!, b = m.ball, t = pl.team, s = t === 0 ? 1 : -1;
    const gx = goalX(r, t), own = goalX(r, 1 - t), maxX = r.len / 2 - 1;
    const carrier = b.owner, ours = carrier >= 0 && m.p[carrier]!.team === t;
    pl.run = false;
    const first = t * r.team, enemy = (1 - t) * r.team;
    if (b.keep >= 0) {
        // a keeper holds it: ours spread out for the throw, theirs fall back
        const k = i - first;
        if (b.keep === t) { pl.tx = own + s * (3 + k * 2.5); pl.ty = [r.wid * 0.3, -r.wid * 0.3, 0][k] ?? 0; }
        else { pl.tx = s * (r.len * 0.05 + k * 1.2); pl.ty = [r.wid * 0.25, -r.wid * 0.25, 0][k] ?? 0; }
        return;
    }
    if (carrier === i) {
        const dG = hyp(gx - pl.x, pl.y);
        let near = m.p[enemy]!, open = 1e9;
        for (let j = enemy; j < enemy + r.team; j++) {
            const f = m.p[j]!, distance = hyp(f.x - pl.x, f.y - pl.y);
            if (distance < open) { open = distance; near = f; }
        }
        const angle = dG < r.shootFrom ? Math.abs(atan2(pl.y, s * (gx - pl.x))) : 1;
        const inFront = s * (gx - pl.x) > 0.4;
        if (inFront && dG < r.shootFrom && angle < 0.9 && (rnd(m) < 0.15 || (dG < 3.5 && rnd(m) < 0.5))) pl.wantShot = 0.35 + rnd(m) * 0.6;
        else if (open < (r.football ? 2.2 : r.floorball ? 1.85 : 2.8) && rnd(m) < 0.4) pl.wantPass = true;
        // on towards the slot in front of the goal, away from whoever comes
        const away = clamp(pl.y - (near.y - pl.y) * 0.8, -r.wid / 2 + 1, r.wid / 2 - 1);
        pl.tx = s * (r.len / 2 - r.goalLine - 2.4); pl.ty = away * 0.5;
        if (!inFront) { pl.tx = s * (r.len / 2 - r.goalLine - 3); pl.ty = Math.sign(pl.y || 1) * (r.goalW / 2 + 1.2); }
        pl.run = dG > 6;
        return;
    }
    if (ours) {
        const c = m.p[carrier]!, side = Math.sign(c.y || (i % 2 ? 1 : -1));
        if (r.floorball) {
            const cut = i === (carrier === first ? first + 1 : first);
            pl.tx = cut ? clamp(c.x + s * 3.8, -maxX + 1.6, maxX - 1.6) : clamp(c.x - s * 2.6, -maxX, maxX);
            pl.ty = side * r.wid * (cut ? -.21 : .32);
            pl.run = true;
            return;
        }
        const k = i - first - (i > carrier ? 1 : 0);
        const slot = r.glide && s * (gx - c.x) < 8;
        const ahead = k === 0 ? 3 : k === 1 ? -3.2 : 7;
        pl.tx = slot ? gx - s * (k === 1 ? 10 : k === 0 ? 2.8 : 5)
            : clamp(c.x + s * ahead, -maxX, maxX);
        pl.ty = slot ? (k === 0 ? -side * 1.5 : k === 1 ? side * 4 : -side * 7)
            : clamp(side * r.wid * (k === 0 ? -.25 : k === 1 ? .3 : .19), -r.wid / 2 + .8, r.wid / 2 - .8);
        pl.run = hyp(pl.tx - pl.x, pl.ty - pl.y) > 3;
        return;
    }
    if (carrier < 0) {
        // a loose ball: whoever of us is nearest goes for it, the others cover
        const lead = 0.35, bx = b.x + b.vx * lead, by = b.y + b.vy * lead;
        const chaser = nearestTo(m, t, bx, by, -1, true);
        if (chaser === i || (seatAt(m, chaser) >= 0 && (chaser === first ? first + 1 : first) === i && hyp(pl.x - bx, pl.y - by) < 3)) {
            pl.tx = bx; pl.ty = by; pl.run = true;
            return;
        }
        const k = i - first;
        pl.tx = own + s * (r.len * 0.18 + k * 1.5) + (b.x - own) * 0.35; pl.ty = b.y * 0.4 + (k % 2 ? 1.4 : -1.4);
        return;
    }
    // they have it: the nearest presses, the others mark their nearest
    const c = m.p[carrier]!;
    const presser = nearestTo(m, t, c.x, c.y);
    const gdx = own - c.x, gdy = -c.y, gd = hyp(gdx, gdy) || 1;
    if (presser === i) {
        pl.tx = c.x + (gdx / gd) * 0.7; pl.ty = c.y + (gdy / gd) * 0.7; pl.run = true;
        const st = stick(r, pl);
        if (hyp(b.x - st.x, b.y - st.y) < 0.75 && pl.tackleCool === 0 && rnd(m) < 0.35) pl.wantTackle = true;
        return;
    }
    // Pair remaining computer defenders and opponents in shirt order.
    let markIndex = enemy;
    for (let j = first; j < i; j++) if (j !== presser && seatAt(m, j) < 0) markIndex++;
    if (markIndex >= carrier) markIndex++;
    const mark = m.p[markIndex]!;
    const mdx = own - mark.x, mdy = -mark.y, md = hyp(mdx, mdy) || 1;
    pl.tx = mark.x + (mdx / md) * 1.2; pl.ty = mark.y + (mdy / md) * 1.2;
}

function keeper(): Keeper { return { x: 0, y: 0, vy: 0, hold: 0, dive: 0, tried: false, see: -1, miss: 0 }; }
/** Where side `t`'s keeper stands: a little in front of its own goal line (team 0 defends -x). */
export function keeperX(r: TeamRules, t: number): number { return goalX(r, 1 - t) + (t === 0 ? 1 : -1) * 0.45; }

/** The keepers follow the ball across their goal, save what comes near and throw it out. */
function keepers(m: Match, dt: number) {
    const r = m.rules, b = m.ball, hw = r.goalW / 2;
    for (const t of [0, 1]) {
        const k = m.k[t]!, s = t === 0 ? 1 : -1, gl = goalX(r, 1 - t);
        k.x = keeperX(r, t);
        k.dive = Math.max(0, k.dive - dt);
        // where the ball would cross the line, if it comes this way; else level with it
        let want = b.y * 0.45;
        if (b.owner < 0 && s * b.vx < -1) {
            const tt = (gl - b.x) / b.vx;
            if (tt > 0 && tt < 1.2) want = b.y + b.vy * tt;
        }
        want = clamp(want, -hw + 0.2, hw - 0.2);
        const top = k.dive > 0 ? r.keeperSpeed * 1.7 : r.keeperSpeed;
        k.vy = clamp((want - k.y) * 9, -top, top);
        if (r.football) footKeeper(r, k, m, s, gl, k.see < 0 && b.owner < 0 ? rnd(m) : 0.5, m.ease[t]!, dt);
        if (k.hold <= 0) k.y += k.vy * dt;
        if (b.keep === t) {
            b.x = k.x + s * 0.3; b.y = k.y; b.h = 0.5; b.vx = 0; b.vy = 0; b.vh = 0;
            k.hold -= dt;
            if (k.hold <= 0) throwOut(m, t);
            continue;
        }
        if (b.owner >= 0 || b.keep >= 0 || m.phase !== 'play') { k.tried = false; continue; }
        if (Math.abs(b.x - k.x) > r.keeperReach + .71) { k.tried = false; continue; }
        const dx = b.x - k.x, dy = b.y - k.y, d = hyp(dx, dy), sp = hyp(b.vx, b.vy);
        const reach = r.keeperReach + (sp > 8 && !r.football ? 0.3 : 0);
        if (d > reach + 0.4) k.tried = false;
        if (d < reach && b.h < r.goalH && !k.tried) {
            k.tried = true;
            const chance = r.football ? 0.94 : clamp(1.5 - sp / 30 - d * 0.35, 0.5, 0.97);
            if (rnd(m) < chance) {
                m.events.push({ k: 'save', team: t });
                if (sp < 12 || (r.football && Math.abs(dy) < 0.45)) { b.keep = t; k.hold = 0.9; b.last = -1; b.by = -1; }
                else {
                    // a rebound out into the court, off to a side
                    const out = atan2(dy || (rnd(m) - 0.5), s * 0.7);
                    const v = sp * 0.35;
                    b.vx = s * Math.abs(cos(out)) * v; b.vy = sin(out) * v; b.vh = 1;
                    b.x = k.x + s * 0.45; b.last = -1; b.by = -1;
                    k.dive = 0.4;
                }
            } else k.dive = 0.4;
        }
    }
}

/** Keeper `t` throws the ball to the free team mate farthest from any opponent. */
function throwOut(m: Match, t: number) {
    const b = m.ball, k = m.k[t]!;
    let best = -1, score = -1e9;
    for (let j = 0; j < m.p.length; j++) {
        const q = m.p[j]!;
        if (q.team !== t) continue;
        const free = Math.min(...m.p.filter((o) => o.team !== t).map((o) => hyp(o.x - q.x, o.y - q.y)));
        const sc = free - hyp(q.x - k.x, q.y - k.y) * 0.15;
        if (sc > score) { score = sc; best = j; }
    }
    const q = m.p[best]!, d = hyp(q.x - b.x, q.y - b.y), v = clamp(5 + d, 6, m.rules.passMax), dir = atan2(q.y - b.y, q.x - b.x);
    b.owner = -1; b.keep = -1; b.last = -1; b.by = -1; b.h = 0.3; b.vh = 0.5;
    b.vx = cos(dir) * v; b.vy = sin(dir) * v;
    const one = alone(m, t);
    if (one >= 0) m.ctl[one] = best;
    m.events.push({ k: 'pass', team: t, who: -1 });
}
