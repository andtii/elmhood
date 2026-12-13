// A game of badminton made for children (AGENTS.md section 46): run to where the shuttle comes down
// (a ring on the floor shows where) and the racket hits it back by itself. One button smashes. The
// serve goes by itself, any shuttle that lands on the other half is in, first to 7. Pure and seeded:
// the host's page steps it at 60 Hz and sends what it looks like (frame.ts); the computer plays the
// side nobody plays, kindly.
//
// The court's frame: x along the court with the net at x = 0, side 0 at x < 0 (it plays towards
// +x), y across, h up. The court is the real one (13.4 m long); the whole doubles width is in.

/** Half the court's length, half the singles width, the short service line from the net, the net's height. */
export const HALF_L = 6.7, HALF_W = 2.59, SHORT = 1.98, NET_H = 1.55;
/** Half the doubles width: the outer lines drawn on the floor, and what is in. */
export const HALF_WD = 3.05;
/** First to this many wins. No two clear: a game is short. */
export const POINTS = 7;

/** A shuttle slows hard in the air: its drag makes about 6.7 m/s its fastest fall. */
const DRAG = 0.22, G = 9.81;
/** A child runs fast and starts at once; the computer is a little slower. */
const SPEED = 6.2, CPU_SPEED = 3.9, ACCEL = 40;
/** How far a player's racket reaches by itself (m), and between which heights. */
export const REACH = 2.0, CPU_REACH = 1.4;
const LOW = 0.12, HIGH = 3.6;
/** How long after the button is let go the next hit is still a smash (s), how long a swing looks (s). */
const CHARGE = 0.7, SWING = 0.3;
/** A serve comes by itself after this long (s); a person may serve sooner with the button. */
export const SERVE_WAIT = 1.4;
/** The pause after a point (s). */
const PAUSE = 1.8;

export type Pad = { mx: number; my: number; a: boolean; b: boolean };
export const NO_PAD: Pad = { mx: 0, my: 0, a: false, b: false };

export type Shot = 'serve' | 'clear' | 'smash' | 'drop' | 'net';
export type Player = { x: number; y: number; vx: number; vy: number; swing: number; hard: boolean; face: number; charge: number };
export type Shuttle = { x: number; y: number; h: number; vx: number; vy: number; vh: number; last: number; live: boolean };
export type Phase = 'serve' | 'rally' | 'point' | 'over';
export type BadEvent =
    | { k: 'hit'; side: number; shot: Shot }
    | { k: 'swing'; side: number }
    | { k: 'net' }
    | { k: 'land'; inside: boolean }
    | { k: 'point'; side: number; why: 'in' | 'out' | 'net' | 'serve' }
    | { k: 'end'; side: number };

export type Game = {
    phase: Phase;
    /** how long the serve or the pause after a point has waited (s) */
    wait: number;
    score: [number, number];
    /** who serves the next point (the one who won the last) */
    server: number;
    p: [Player, Player];
    s: Shuttle;
    /** where the shuttle in the air will come down (the ring on the floor), while it flies */
    land: { x: number; y: number } | null;
    humans: [boolean, boolean];
    events: BadEvent[];
    cpu: [Cpu, Cpu];
    prevA: [boolean, boolean];
    seed: number;
    /** the shots in this rally */
    rally: number;
};
type Cpu = { tx: number; ty: number; react: number; leave: boolean; planned: boolean };

function rnd(g: Game) {
    let t = (g.seed = (g.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Which way side `s` plays: +1 towards +x for side 0. */
export const dir = (s: number) => (s === 0 ? 1 : -1);
const sideOf = (x: number) => (x < 0 ? 0 : 1);

export function newGame(humans: [boolean, boolean], seed = 1): Game {
    const g: Game = {
        phase: 'serve', wait: 0, score: [0, 0], server: 0,
        p: [mkPlayer(0), mkPlayer(1)],
        s: { x: 0, y: 0, h: 1, vx: 0, vy: 0, vh: 0, last: 0, live: false },
        land: null,
        humans, events: [], cpu: [mkCpu(), mkCpu()], prevA: [false, false], seed: seed | 0 || 1, rally: 0,
    };
    // a person serves first (against the computer), so the game starts with them
    g.server = humans[0] && !humans[1] ? 0 : humans[1] && !humans[0] ? 1 : rnd(g) < 0.5 ? 0 : 1;
    toServe(g);
    return g;
}
function mkPlayer(s: number): Player { return { x: -dir(s) * 3.5, y: 0, vx: 0, vy: 0, swing: -1, hard: false, face: s === 0 ? 0 : Math.PI, charge: 99 }; }
function mkCpu(): Cpu { return { tx: 0, ty: 0, react: 0, leave: false, planned: false }; }

/** Where both stand before a serve: in the middle of their half. */
export function servePlaces(g: Game) {
    const s = g.server, r = 1 - s;
    return { server: { x: -dir(s) * 3.4, y: 0 }, receiver: { x: -dir(r) * 3.6, y: 0 } };
}
function toServe(g: Game) {
    g.phase = 'serve'; g.wait = 0; g.rally = 0; g.land = null;
    const pl = servePlaces(g);
    Object.assign(g.p[g.server], { x: pl.server.x, y: pl.server.y, vx: 0, vy: 0, swing: -1, charge: 99 });
    Object.assign(g.p[1 - g.server], { x: pl.receiver.x, y: pl.receiver.y, vx: 0, vy: 0, swing: -1, charge: 99 });
    holdShuttle(g);
    g.cpu = [mkCpu(), mkCpu()];
}
function holdShuttle(g: Game) {
    const p = g.p[g.server];
    Object.assign(g.s, { x: p.x + dir(g.server) * 0.35, y: p.y + 0.25, h: 1.0, vx: 0, vy: 0, vh: 0, last: g.server, live: false });
}

/** One step of the shuttle in the air (drag against its speed, gravity). */
function fly(b: { x: number; y: number; h: number; vx: number; vy: number; vh: number }, dt: number) {
    const v = Math.hypot(b.vx, b.vy, b.vh), k = DRAG * v * dt;
    b.vx -= b.vx * k; b.vy -= b.vy * k; b.vh -= b.vh * k + G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt;
}

/** Where a shuttle flown on from `s` comes down, and how high it crosses the net (Infinity: it doesn't). */
export function flyOut(s: { x: number; y: number; h: number; vx: number; vy: number; vh: number }) {
    const b = { x: s.x, y: s.y, h: s.h, vx: s.vx, vy: s.vy, vh: s.vh };
    let net = Infinity;
    for (let i = 0; i < 2400 && b.h > 0; i++) {
        const px = b.x, ph = b.h;
        fly(b, 1 / 240);
        if (Math.sign(px) !== Math.sign(b.x) && px !== 0) net = ph + (b.h - ph) * (px / (px - b.x));
    }
    return { x: b.x, y: b.y, net };
}

/** The velocity that sends it from (x, y, h) to (tx, ty) at `el` radians up: the speed found by halving. */
function aim(x: number, y: number, h: number, tx: number, ty: number, el: number) {
    const d = Math.hypot(tx - x, ty - y) || 1, ux = (tx - x) / d, uy = (ty - y) / d;
    const vel = (v: number) => ({ x, y, h, vx: ux * v * Math.cos(el), vy: uy * v * Math.cos(el), vh: v * Math.sin(el) });
    let lo = 1, hi = 60;
    for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2, o = flyOut(vel(mid));
        if (Math.hypot(o.x - x, o.y - y) < d) lo = mid; else hi = mid;
    }
    return vel((lo + hi) / 2);
}

/** Sends the shuttle to (tx, ty): a high lob (serve, clear), a short lob (drop), or hard and down
 *  (smash). Every shot clears the net: a racket that hits by itself never puts it in the net. */
function strike(g: Game, side: number, shot: Shot, tx: number, ty: number) {
    const s = g.s;
    let v: { vx: number; vy: number; vh: number };
    if (shot === 'smash') {
        const d = Math.hypot(tx - s.x, ty - s.y) || 1, sp = g.humans[side] ? 22 : 15;
        let ang = Math.atan2(-s.h, d) * 0.6;
        const send = () => ({ vx: ((tx - s.x) / d) * sp * Math.cos(ang), vy: ((ty - s.y) / d) * sp * Math.cos(ang), vh: sp * Math.sin(ang) });
        for (let i = 0; i < 24 && flyOut({ ...s, ...send() }).net < NET_H + 0.25; i++) ang += 0.04;
        v = send();
    } else {
        let el = shot === 'drop' ? 0.95 : 1.05;
        v = aim(s.x, s.y, s.h, tx, ty, el);
        for (let i = 0; i < 6 && flyOut({ ...s, ...v }).net < NET_H + 0.4; i++) { el += 0.08; v = aim(s.x, s.y, s.h, tx, ty, el); }
    }
    Object.assign(s, { vx: v.vx, vy: v.vy, vh: v.vh, last: side, live: true });
    const o = flyOut(s);
    g.land = { x: o.x, y: o.y };
    g.rally++;
    g.events.push({ k: 'hit', side, shot });
}

/** What a hit plays. A person: a high lob away from the other player (the stick sideways picks the
 *  side), a smash when the button was pressed just before. The computer: lobs and short lobs, kind
 *  ones, mostly towards the middle. */
function chooseShot(g: Game, side: number, human: boolean, my: number): { shot: Shot; tx: number; ty: number } {
    const d = dir(side), p = g.p[side], other = g.p[1 - side];
    if (human) {
        const ty = Math.abs(my) > 0.3 ? Math.sign(my) * 2.1 : clamp(-other.y * 0.9 + (other.y === 0 ? 1.2 : 0), -2.1, 2.1);
        if (p.charge < CHARGE) return { shot: 'smash', tx: d * 4.2, ty };
        const deep = Math.abs(other.x) < 3.4 ? 5.4 : 2.6;   // over them when they stand near, short when far back
        return { shot: 'clear', tx: d * deep, ty };
    }
    // the computer: a few steps away from the child (they have to run, but can get there), never on
    // the lines; a little farther as the rally goes on
    const far = 2.5 + Math.min(1.0, g.rally * 0.08) + rnd(g) * 0.7;
    for (let i = 0; i < 12; i++) {
        const a = rnd(g) * Math.PI * 2;
        const along = -other.x * d + Math.cos(a) * far, ty = other.y + Math.sin(a) * far;
        if (along < 2.2 || along > 5.9 || Math.abs(ty) > 2.4) continue;
        return { shot: along < 3.2 ? 'drop' : 'clear', tx: d * along, ty };
    }
    return { shot: 'clear', tx: d * (Math.abs(other.x) > 4 ? 2.6 : 5.6), ty: other.y > 0 ? -2 : 2 };
}

function point(g: Game, side: number, why: 'in' | 'out' | 'net' | 'serve') {
    g.score[side]++;
    g.events.push({ k: 'point', side, why });
    g.server = side;
    g.s.live = false;
    g.land = null;
    if (g.score[side] >= POINTS) { g.phase = 'over'; g.events.push({ k: 'end', side }); return; }
    g.phase = 'point'; g.wait = 0;
}

/** Whether a shuttle coming down at (x, y) is in, for a shot from `side`: anywhere on the other half. */
export function inside(x: number, y: number, side: number) {
    const along = x * dir(side);
    return along > 0 && along <= HALF_L + 0.05 && Math.abs(y) <= HALF_WD + 0.05;
}

/** Where the shuttle will be: a copy flown on, the points every 1/30 s. */
function predict(s: Shuttle) {
    const b = { ...s }, out: { x: number; y: number; h: number }[] = [];
    for (let i = 0; i < 600 && b.h > 0; i++) { fly(b, 1 / 60); if (i % 2) out.push({ x: b.x, y: b.y, h: b.h }); }
    return out;
}

/** The computer's side: go where the shuttle comes, and now and then not quite. */
function cpuThink(g: Game, side: number, dt: number): Pad {
    const me = g.p[side], c = g.cpu[side], s = g.s, d = dir(side);
    const home = { x: -d * 3.4, y: 0 };
    if (g.phase !== 'rally' || !s.live || s.last === side) {
        c.planned = false; c.react = 0.3 + rnd(g) * 0.25;
        return steer(me, home.x, home.y);
    }
    if (c.react > 0) { c.react -= dt; return NO_PAD; }
    if (!c.planned) {
        c.planned = true;
        const land = g.land;
        // out shuttles it lets go; and it misses some (a smash more often), more as a rally goes on
        const out = land ? !inside(land.x, land.y, 1 - side) : false;
        const fast = Math.hypot(s.vx, s.vy, s.vh) > 13;
        c.leave = out || rnd(g) < Math.min(0.5, 0.1 + g.rally * 0.025 + (fast ? 0.35 : 0));
        const path = predict(s);
        const meet = path.find((q) => q.x * d < 0 && q.h < 2.0) ?? path.at(-1) ?? { x: home.x, y: home.y, h: 1 };
        c.tx = meet.x; c.ty = meet.y;
        if (c.leave && !out) {
            // runs for it but stops short
            c.tx = me.x + (c.tx - me.x) * 0.45; c.ty = me.y + (c.ty - me.y) * 0.45;
        }
    }
    return steer(me, c.tx - d * 0.2, c.ty);
}
function steer(p: Player, x: number, y: number): Pad {
    const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy);
    if (l < 0.1) return NO_PAD;
    const k = Math.min(1, l / 0.5);
    return { mx: (dx / l) * k, my: (dy / l) * k, a: false, b: false };
}

/** One step: the pads of the sides people play (null: the computer's). */
export function step(g: Game, pads: (Pad | null)[], dt: number) {
    g.events = [];
    if (g.phase === 'over') return;
    g.wait += dt;
    if (g.phase === 'point') {
        if (g.s.h > 0) { fly(g.s, dt); if (g.s.h < 0) { g.s.h = 0; g.s.vx = g.s.vy = g.s.vh = 0; } }
        if (g.wait > PAUSE) toServe(g);
        return;
    }
    for (let side = 0; side < 2; side++) {
        const human = !!(g.humans[side] && pads[side]);
        const pad = human ? pads[side]! : cpuThink(g, side, dt);
        const p = g.p[side], d = dir(side);
        const button = pad.a || pad.b, press = button && !g.prevA[side];
        g.prevA[side] = button;
        p.charge += dt;
        // the button: a swing you see; held, or let go within CHARGE, the next hit is a smash
        if (button) p.charge = 0;
        if (press && p.swing < 0 && g.phase === 'rally') { p.swing = 0; p.hard = true; g.events.push({ k: 'swing', side }); }
        const still = g.phase === 'serve';
        const top = human ? SPEED : CPU_SPEED, tx = still ? 0 : pad.mx * top, ty = still ? 0 : pad.my * top;
        const k = Math.min(1, ACCEL * dt / Math.max(0.01, Math.hypot(tx - p.vx, ty - p.vy) / top));
        p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k;
        p.x = clamp(p.x + p.vx * dt, d > 0 ? -HALF_L - 1.2 : 0.4, d > 0 ? -0.4 : HALF_L + 1.2);
        p.y = clamp(p.y + p.vy * dt, -HALF_WD - 1, HALF_WD + 1);
        if (Math.hypot(p.vx, p.vy) > 0.4) p.face = Math.atan2(p.vy, p.vx);
        else p.face += (Math.atan2(0, d) - p.face) * Math.min(1, dt * 4);
        if (p.swing >= 0) { p.swing += dt; if (p.swing > SWING + 0.15) p.swing = -1; }
        // the serve: by itself after a moment, or a person's button sooner; always high to the middle
        if (g.phase === 'serve' && side === g.server && (g.wait > SERVE_WAIT || (human && press && g.wait > 0.3))) {
            p.swing = 0; p.hard = false; p.charge = 99;
            g.events.push({ k: 'swing', side });
            g.phase = 'rally'; g.wait = 0;
            g.s.h = 1.0;
            strike(g, side, 'serve', d * (3.6 + rnd(g) * 0.8), (rnd(g) - 0.5) * 1.6);
            continue;
        }
        // the racket meets it by itself: within reach, on our side, not our own shot
        const s = g.s;
        if (g.phase === 'rally' && s.live && s.last !== side && sideOf(s.x) === side && s.vh < 1) {
            const reach = human ? REACH : CPU_REACH;
            if (Math.hypot(s.x - p.x, s.y - p.y) <= reach && s.h > LOW && s.h < HIGH && !(g.cpu[side].leave && !human)) {
                const c = chooseShot(g, side, human, pad.my);
                strike(g, side, c.shot, c.tx, c.ty);
                p.swing = 0; p.hard = c.shot === 'smash'; p.charge = 99;
                g.events.push({ k: 'swing', side });
            }
        }
    }
    if (g.phase === 'serve') { holdShuttle(g); return; }
    const s = g.s;
    if (!s.live) return;
    const px = s.x, ph = s.h;
    fly(s, dt);
    if (Math.sign(px) !== Math.sign(s.x) && px !== 0) {
        const hAt = ph + (s.h - ph) * (px / (px - s.x));
        if (hAt < NET_H && Math.abs(s.y) < HALF_WD + 0.1) {
            s.x = px; s.vx = 0; s.vy *= 0.2; s.vh = Math.min(0, s.vh);
            g.events.push({ k: 'net' });
            s.live = false;
            point(g, 1 - s.last, 'net');
            return;
        }
    }
    if (s.h <= 0) {
        s.h = 0;
        const ok = inside(s.x, s.y, s.last);
        g.events.push({ k: 'land', inside: ok });
        point(g, ok ? s.last : 1 - s.last, ok ? 'in' : 'out');
    }
}
