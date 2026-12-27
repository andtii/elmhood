// What is football's own in the team game (team.ts): the numbers, the ball at the feet, where a
// shot goes, the goalkeeper's dive and what the computer's players do. Pure, seeded by the match;
// compiled by Velt too, so nothing here imports a value from team.ts (which imports this).
import { atan2, clamp, cos, hyp, sin, turn } from '../../gamekit/src/num.ts';
import type { Keeper, Match, Player, SportRules, TeamRules } from './team.ts';

/** Football three a side and a keeper, on a small pitch with low boards: five-a-side goals. */
export const FOTBOLL: SportRules = {
    football: true, corner: 2, goalLine: 1.5, goalW: 4.2, goalH: 1.9, goalD: 0.9, team: 3,
    speed: 6.1, sprint: 8.1, accel: 27, reach: 0.42,
    shotMin: 16, shotMax: 27, passMax: 20, roll: 2, bounce: 0.6, shootFrom: 13,
    seconds: 300, overtime: 120,
    ball: 0.13, loft: 1.9, keeperReach: 0.85, keeperSpeed: 2.7,
};

/** Seconds after a goal: long enough to run off and cheer. */
export const CHEER_S = 3.2;
/** At a kick-off the other side stands this far from the ball (m). */
export const KICKOFF = 4;
/** How long a tackle's lunge can win the ball (s), and the push it gives (m/s). */
export const LUNGE = 0.26, LUNGE_V = 4.2;
/** Nobody can take the ball from whoever has just got it for this long (s). */
export const SETTLE = 0.45;

// Lateral acceleration in metres/s². Bend back towards the far corner.
// A tapped shot stays straight and low.
export function bend(y: number, charge: number): number {
    return -clamp(y, -1, 1) * charge * 9;
}

/** How far ahead of the foot's reach the ball rolls (m): small touches, longer the faster one runs. */
export function touchAhead(speed: number, clock: number): number {
    const f = clock * 2.3 - Math.floor(clock * 2.3);
    return speed * 0.058 * 4 * f * (1 - f);
}

/** Where a shot goes: the way one faces picks the side of the goal, and the ball goes most of the way
 *  to that corner by itself, away from the keeper (at `ky`). Turned away from the goal it goes straight on. */
export function footAim(x: number, y: number, face: number, gx: number, hw: number, ky: number): number {
    const d = turn(face - atan2(-y, gx - x));
    if (Math.abs(d) > 1.25) return face;
    const c = cos(face);
    // where the way one faces meets the goal line; almost along the line it is that side's corner
    const cross = c * (gx - x) > 0.05 ? y + (sin(face) / c) * (gx - x) : sin(face) * 99;
    const off = cross - ky;
    const side = Math.abs(off) > 0.15 ? (off > 0 ? 1 : -1) : ky > 0 ? -1 : 1;
    const wide = clamp(cross, 0.3 - hw, hw - 0.3);
    return atan2(wide + (side * (hw - 0.42) - wide) * 0.7 - y, gx - x);
}

/** How hard the computer plays against people alone on their side, by its lead (`margin` > 0: the
 *  people lead): 1 is how it plays itself. A child who is behind gets time on the ball, one who leads by five a real match. */
export function footEase(margin: number, played: number): number {
    // (whoever has just sat down is finding the keys: it warms up for half a minute)
    return Math.max(0.2, clamp(0.68 + margin * 0.12, 0.36, 1.4) - 0.5 * Math.max(0, 1 - played / 30));
}
/** And how well it plays for the people's own side (their keeper, their team mates): better the more they are behind. */
export function footHelp(margin: number): number { return clamp(1 - margin * 0.1, 0.55, 1.2); }
/** How fast its players run then, as a share of what a person's do. */
export function footTempo(ease: number): number { return Math.min(1.02, 0.74 + 0.28 * ease); }

/** The spots of a kick-off: x towards the own goal, y across. `starts`: their side has the ball. */
export function kickSpot(r: TeamRules, i: number, starts: boolean): number[] {
    if (starts) return i === 0 ? [0.5, 0] : [2.4, (i === 1 ? 1 : -1) * r.wid * 0.27];
    return i === 0 ? [KICKOFF + 0.6, 0] : [r.len * 0.2, (i === 1 ? 1 : -1) * r.wid * 0.24];
}

/** The keeper follows the ball in short steps; a shot is read after a moment, and then it throws itself. */
export function footKeeper(r: TeamRules, k: Keeper, m: Match, s: number, gl: number, chance: number, ease: number, dt: number) {
    const b = m.ball, hw = r.goalW / 2, sharp = clamp((ease - 0.6) / 0.8, 0, 1);
    const tt = b.owner < 0 && s * b.vx < -6 ? (gl - b.x) / b.vx : -1;
    const y = b.y + b.vy * tt;
    if (tt > 0 && tt < 0.95 && Math.abs(y) < hw + 0.7) {
        if (k.see < 0) { k.see = 0.2 - 0.12 * sharp + 0.08 * chance; k.miss = (chance - 0.5) * (1.5 - sharp); }
        k.see = Math.max(0, k.see - dt);
        const want = clamp(y + k.miss, 0.1 - hw, hw - 0.1);
        const far = Math.abs(want - k.y);
        const top = k.see > 0 ? 0.6 : far > 0.35 ? r.keeperSpeed * (1.05 + 0.95 * sharp) : r.keeperSpeed;
        k.vy = clamp((want - k.y) * 12, -top, top);
        if (k.see <= 0 && far > 0.6) k.dive = 0.45;
    } else {
        k.see = -1;
        const top = k.dive > 0 ? 0.8 : r.keeperSpeed;
        k.vy = clamp((clamp(b.y * 0.42, 0.5 - hw, hw - 0.5) - k.y) * 6, -top, top);
    }
}

function near(m: Match, from: number, x: number, y: number, but: number): number {
    let best = 1e9;
    for (let j = from; j < from + m.rules.team; j++) if (j !== but) best = Math.min(best, hyp(m.p[j].x - x, m.p[j].y - y));
    return best;
}

/** What the computer's player `i` with the ball does. `dice`: two numbers 0..1; `ease`: how well its side plays. */
export function footCarry(m: Match, i: number, pl: Player, gx: number, ease: number, dice: number[]) {
    const r = m.rules, s = gx > 0 ? 1 : -1, t = pl.team, first = t * r.team, enemy = (1 - t) * r.team;
    const dG = hyp(gx - pl.x, pl.y), inFront = s * (gx - pl.x);
    // whoever stands in the way, nearest first
    let wayY = 0, press = 1e9;
    for (let j = enemy; j < enemy + r.team; j++) {
        const o = m.p[j], ahead = s * (o.x - pl.x), d = hyp(o.x - pl.x, o.y - pl.y);
        if (ahead > -0.8 && d < press) { press = d; wayY = o.y; }
    }
    const angle = inFront > 0.5 ? Math.abs(atan2(pl.y, inFront)) : 2;
    if (dG < r.shootFrom && angle < 0.95 && m.held > 0.3 && dice[0] < (dG < 8 ? 0.6 : 0.24) * (0.4 + 0.6 * ease)) {
        pl.wantShot = 0.3 + dice[1] * 0.5;
        // the corner the keeper is farther from, or the other one by mistake
        const ky = m.k[1 - t].y, side = (ky > 0 ? -1 : 1) * (dice[1] < 0.8 ? 1 : -1);
        pl.aim = atan2(side * r.goalW * 0.42 - pl.y, gx - pl.x);
    } else if (m.held > 0.6) {
        // a pass to somebody free: when pressed, or when it opens the way to the goal
        let best = -1, score = press < 2.6 ? 1.1 : 3.1;
        for (let j = first; j < first + r.team; j++) {
            if (j === i) continue;
            const q = m.p[j], d = hyp(q.x - pl.x, q.y - pl.y);
            const free = Math.min(4, near(m, enemy, q.x, q.y, -1)), lane = near(m, enemy, (q.x + pl.x) / 2, (q.y + pl.y) / 2, -1);
            const sc = free * 0.7 + clamp(s * (q.x - pl.x) * 0.16, -1, 1.4) - (lane < 1.1 ? 2 : 0) - (d > 17 || d < 3 ? 2 : 0);
            if (sc > score) { score = sc; best = j; }
        }
        if (best >= 0 && dice[0] < 0.5) { pl.wantPass = true; pl.aim = atan2(m.p[best].y - pl.y, m.p[best].x - pl.x); }
    }
    // on towards the goal, round whoever comes
    let ty = pl.y * 0.45;
    if (press < 4.5) ty = pl.y + (pl.y >= wayY ? 1 : -1) * 2.6;
    pl.tx = s * Math.min(s * (gx - s * 3.2), s * pl.x + 4.5);
    pl.ty = clamp(ty, 1.6 - r.wid / 2, r.wid / 2 - 1.6);
    if (inFront < 1) { pl.tx = gx - s * 5; pl.ty = pl.y * 0.6; }
    pl.run = press > 2.2 && dG > 6;
}

/** Where a computer's player without the ball goes. `order`: which of its side's players it is, of
 *  those with nothing else to do (0 the first); `side`: who has the ball, 1 ours, 0 nobody, -1 theirs. */
export function footShape(m: Match, pl: Player, gx: number, order: number, side: number) {
    const r = m.rules, s = gx > 0 ? 1 : -1, b = m.ball, maxX = r.len / 2 - 2.4, half = r.wid / 2 - 1.8;
    const wing = b.y > 0 ? -1 : 1;
    if (side > 0) {
        // one runs in behind on the far side, the other shows for a pass
        if (order === 0) { pl.tx = clamp(b.x + s * 7.5, -maxX, maxX); pl.ty = wing * half * 0.62; }
        else { pl.tx = clamp(b.x - s * 2.5, -maxX, maxX); pl.ty = clamp(b.y + wing * 5.5, -half, half); }
        pl.run = hyp(pl.tx - pl.x, pl.ty - pl.y) > 3;
        return;
    }
    // between the ball and the own goal; the second one farther out on the other side
    const own = -gx, deep = order === 0 ? 0.42 : 0.62;
    pl.tx = own + (b.x - own) * deep; pl.ty = b.y * (order === 0 ? 0.5 : 0.1) + (order === 0 ? 0 : wing * 3);
    pl.run = side < 0 && hyp(pl.tx - pl.x, pl.ty - pl.y) > 3.5;
}

/** After a goal: the scorer runs for the corner flag side, the team after, the others walk back. */
export function footCheer(m: Match, i: number, scored: number) {
    const r = m.rules, pl = m.p[i], s = scored === 0 ? 1 : -1;
    pl.run = false;
    if (pl.team !== scored) { pl.tx = pl.x; pl.ty = pl.y; return; }
    const lead = m.scorer >= 0 && m.p[m.scorer].team === scored ? m.scorer : scored * r.team;
    if (i === lead) {
        pl.tx = s * (r.len / 2 - 5); pl.ty = (pl.y >= 0 ? 1 : -1) * (r.wid / 2 - 2.2); pl.run = true;
        return;
    }
    const q = m.p[lead];
    pl.tx = q.x - s * 1.1; pl.ty = q.y + (i % 2 === 0 ? 1 : -1) * 1.1; pl.run = true;
}
