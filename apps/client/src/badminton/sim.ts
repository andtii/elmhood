// A game of badminton singles (AGENTS.md section 46): two players, the shuttle, the net, the
// serve and the points, to 11. Pure and seeded: the host's page steps it at 60 Hz and sends what
// it looks like (frame.ts); the computer plays the side nobody plays.
//
// The court's frame: x along the court with the net at x = 0, side 0 at x < 0 (it plays towards
// +x), y across, h up. Lengths are the real court's (13.4 × 5.18 m for singles).

/** Half the court's length, half the singles width, the short service line from the net, the net's height. */
export const HALF_L = 6.7, HALF_W = 2.59, SHORT = 1.98, NET_H = 1.55;
/** Half the doubles width: the outer lines drawn on the floor. */
export const HALF_WD = 3.05;
/** First to this many, two clear, at most CAP. */
export const POINTS = 11, CAP = 15;

/** A shuttle slows hard in the air: its drag makes about 6.7 m/s its fastest fall. */
const DRAG = 0.22, G = 9.81;
const SPEED = 4.8, CPU_SPEED = 4.3, ACCEL = 24;
/** How long a swing looks for the shuttle (s), how far a player reaches (m) and how high. */
const SWING = 0.32, REACH = 1.15, LOW = 0.08, HIGH = 2.95;
/** A serve comes by itself after this long (s). */
export const SERVE_WAIT = 8;

export type Pad = { mx: number; my: number; a: boolean; b: boolean };
export const NO_PAD: Pad = { mx: 0, my: 0, a: false, b: false };

export type Shot = 'serve' | 'clear' | 'smash' | 'drop' | 'net';
export type Player = { x: number; y: number; vx: number; vy: number; swing: number; hard: boolean; face: number };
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
    humans: [boolean, boolean];
    events: BadEvent[];
    /** the computer's plan per side: where to stand, when to swing, what to play */
    cpu: [Cpu, Cpu];
    prevA: [boolean, boolean]; prevB: [boolean, boolean];
    seed: number;
    /** the shots in this rally (for the computer's mistakes: it errs more as a rally goes on) */
    rally: number;
};
type Cpu = { tx: number; ty: number; react: number; swingAt: number; leave: boolean; shot: Shot | '' };

function rnd(g: Game) {
    let t = (g.seed = (g.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Which way side `s` plays: +1 towards +x for side 0. */
export const dir = (s: number) => (s === 0 ? 1 : -1);
/** The side of the court a point is on. */
const sideOf = (x: number) => (x < 0 ? 0 : 1);

export function newGame(humans: [boolean, boolean], seed = 1): Game {
    const g: Game = {
        phase: 'serve', wait: 0, score: [0, 0], server: 0,
        p: [mkPlayer(0), mkPlayer(1)],
        s: { x: 0, y: 0, h: 1, vx: 0, vy: 0, vh: 0, last: 0, live: false },
        humans, events: [], cpu: [mkCpu(), mkCpu()], prevA: [false, false], prevB: [false, false], seed: seed | 0 || 1, rally: 0,
    };
    g.server = rnd(g) < 0.5 ? 0 : 1;
    toServe(g);
    return g;
}
function mkPlayer(s: number): Player { return { x: -dir(s) * 3.5, y: 0, vx: 0, vy: 0, swing: -1, hard: true, face: s === 0 ? 0 : Math.PI }; }
function mkCpu(): Cpu { return { tx: 0, ty: 0, react: 0, swingAt: -1, leave: false, shot: '' }; }

/** Where the server and the receiver stand: the server's right court when its score is even. */
export function servePlaces(g: Game) {
    const s = g.server, r = 1 - s, even = g.score[s] % 2 === 0;
    // facing the net, side 0's right hand is -y, side 1's is +y; the receiver stands diagonally across
    const sy = (even ? -1 : 1) * dir(s) * 1.3;
    return { server: { x: -dir(s) * (SHORT + 1.2), y: sy }, receiver: { x: -dir(r) * (SHORT + 1.6), y: -sy } };
}
function toServe(g: Game) {
    g.phase = 'serve'; g.wait = 0; g.rally = 0;
    const pl = servePlaces(g);
    Object.assign(g.p[g.server], { x: pl.server.x, y: pl.server.y, vx: 0, vy: 0, swing: -1 });
    Object.assign(g.p[1 - g.server], { x: pl.receiver.x, y: pl.receiver.y, vx: 0, vy: 0, swing: -1 });
    holdShuttle(g);
    g.cpu = [mkCpu(), mkCpu()];
}
/** The shuttle in the server's hand, before the serve. */
function holdShuttle(g: Game) {
    const p = g.p[g.server];
    Object.assign(g.s, { x: p.x + dir(g.server) * 0.35, y: p.y, h: 1.0, vx: 0, vy: 0, vh: 0, last: g.server, live: false });
}

/** One step of the shuttle in the air (drag against its speed, gravity). */
function fly(b: { x: number; y: number; h: number; vx: number; vy: number; vh: number }, dt: number) {
    const v = Math.hypot(b.vx, b.vy, b.vh), k = DRAG * v * dt;
    b.vx -= b.vx * k; b.vy -= b.vy * k; b.vh -= b.vh * k + G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt;
}

/** Where a shuttle sent from (x, y, h) at `v` m/s, `el` radians up, towards (tx, ty) comes down,
 *  and how high it crosses the net (Infinity when it doesn't cross). */
function landing(x: number, y: number, h: number, tx: number, ty: number, v: number, el: number) {
    const d = Math.hypot(tx - x, ty - y) || 1, ux = (tx - x) / d, uy = (ty - y) / d;
    const b = { x, y, h, vx: ux * v * Math.cos(el), vy: uy * v * Math.cos(el), vh: v * Math.sin(el) };
    let net = Infinity;
    for (let i = 0; i < 1200 && b.h > 0; i++) {
        const px = b.x, ph = b.h;
        fly(b, 1 / 240);
        if (Math.sign(px) !== Math.sign(b.x) && px !== 0) net = ph + (b.h - ph) * (px / (px - b.x));
    }
    return { dist: Math.hypot(b.x - x, b.y - y), net, vx: ux * v * Math.cos(el), vy: uy * v * Math.cos(el), vh: v * Math.sin(el) };
}

/** How high a shuttle sent from `s` with velocity `v` crosses the net (Infinity: it doesn't). */
function netHeight(s: { x: number; y: number; h: number }, v: { vx: number; vy: number; vh: number }) {
    const b = { x: s.x, y: s.y, h: s.h, ...v };
    for (let i = 0; i < 600 && b.h > 0; i++) {
        const px = b.x, ph = b.h;
        fly(b, 1 / 240);
        if (Math.sign(px) !== Math.sign(b.x) && px !== 0) return ph + (b.h - ph) * (px / (px - b.x));
    }
    return Infinity;
}

/** The speed that lands it at the target for an angle: found by halving (the distance grows with the speed). */
function aim(x: number, y: number, h: number, tx: number, ty: number, el: number) {
    const d = Math.hypot(tx - x, ty - y);
    let lo = 2, hi = 70;
    for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        if (landing(x, y, h, tx, ty, mid, el).dist < d) lo = mid; else hi = mid;
    }
    return landing(x, y, h, tx, ty, (lo + hi) / 2, el);
}

/** Sends the shuttle from where it is to (tx, ty) as `shot`: high and deep, hard and down, soft and short. */
function strike(g: Game, side: number, shot: Shot, tx: number, ty: number) {
    const s = g.s;
    let el = shot === 'clear' ? 0.92 : shot === 'serve' ? (Math.abs(tx) > 4 ? 0.95 : 0.42) : shot === 'drop' ? 0.35 : shot === 'net' ? 0.9 : -0.18;
    let r = aim(s.x, s.y, s.h, tx, ty, el);
    if (shot === 'smash') {
        // straight and hard: a fixed speed, aimed down at the target (it may meet the net: a fault, as in life)
        const d = Math.hypot(tx - s.x, ty - s.y) || 1, v = 30;
        let ang = Math.atan2(-s.h, d) * 0.7;
        const send = () => ({ vx: ((tx - s.x) / d) * v * Math.cos(ang), vy: ((ty - s.y) / d) * v * Math.cos(ang), vh: v * Math.sin(ang) });
        // a person's smash goes where it is aimed; the computer's (and ours, mostly) is lifted to clear the net
        for (let i = 0; i < 10 && netHeight(s, send()) < NET_H + 0.1; i++) ang += 0.04;
        r = { ...r, ...send() };
    } else {
        // over the net with room: lift it until it clears
        for (let i = 0; i < 8 && r.net < NET_H + 0.12; i++) { el += 0.12; r = aim(s.x, s.y, s.h, tx, ty, el); }
    }
    Object.assign(s, { vx: r.vx, vy: r.vy, vh: r.vh, last: side, live: true });
    g.rally++;
    g.events.push({ k: 'hit', side, shot });
}

/** What a player's swing plays: the button (hard or soft), where the shuttle is, which way the stick points. */
function chooseShot(g: Game, side: number, hard: boolean, mx: number, my: number, cpu = false): { shot: Shot; tx: number; ty: number } {
    const s = g.s, d = dir(side), far = Math.abs(s.x);
    // across: where the stick points, else away from the other player
    const other = g.p[1 - side];
    let ty = Math.abs(my) > 0.3 ? Math.sign(my) * 2.0 : clamp(-other.y * 0.8, -1.8, 1.8);
    // forward on the stick: shorter, back: deeper
    const fwd = mx * d;
    let shot: Shot, depth: number;
    if (hard) {
        if (s.h > 2.1 && far < 5.8) { shot = 'smash'; depth = 3.8 + (fwd < -0.3 ? 1.2 : fwd > 0.3 ? -1 : 0); }
        else { shot = 'clear'; depth = 5.9 + (fwd > 0.3 ? -1.2 : 0); }
    } else if (far < 2.3 && s.h < 1.7) { shot = 'net'; depth = 0.9 + (fwd < -0.3 ? 0.8 : 0); }
    else { shot = 'drop'; depth = 2.4 + (fwd < -0.3 ? 1.2 : 0); }
    if (cpu) {
        // the computer is good, not perfect: a little off, more as the rally goes on, now and then out
        const err = 0.25 + Math.min(0.5, g.rally * 0.03);
        depth += (rnd(g) - 0.5) * err * 2; ty += (rnd(g) - 0.5) * err * 2.2;
        if (rnd(g) < 0.04 + g.rally * 0.004) depth += 1.1;
    }
    return { shot, tx: d * depth, ty: clamp(ty, -2.9, 2.9) };
}

function point(g: Game, side: number, why: 'in' | 'out' | 'net' | 'serve') {
    g.score[side]++;
    g.events.push({ k: 'point', side, why });
    g.server = side;
    g.s.live = false;
    const [a, b] = g.score, top = Math.max(a, b);
    if (top >= POINTS && (Math.abs(a - b) >= 2 || top >= CAP)) { g.phase = 'over'; g.events.push({ k: 'end', side: a > b ? 0 : 1 }); return; }
    g.phase = 'point'; g.wait = 0;
}

/** Whether a shuttle coming down at (x, y) is in, for a shot from `side` (the serve has its box). */
function inside(g: Game, x: number, y: number, side: number, serve: boolean) {
    const d = dir(side), along = x * d;
    if (along <= 0) return false;
    if (serve) {
        const pl = servePlaces(g);
        return along >= SHORT && along <= HALF_L && Math.sign(y) === Math.sign(pl.receiver.y) && Math.abs(y) <= HALF_W;
    }
    return along <= HALF_L && Math.abs(y) <= HALF_W;
}

/** Where the shuttle will be: a copy flown on, the points every 1/30 s. */
function predict(s: Shuttle, steps = 150) {
    const b = { ...s }, out: { x: number; y: number; h: number; t: number }[] = [];
    for (let i = 0; i < steps * 2 && b.h > 0; i++) { fly(b, 1 / 60); if (i % 2) out.push({ x: b.x, y: b.y, h: b.h, t: (i + 1) / 60 }); }
    return { path: out, land: { x: b.x, y: b.y } };
}

/** The computer's side: go where the shuttle will come within reach, swing in time, play a shot. */
function cpuThink(g: Game, side: number, dt: number): Pad {
    const me = g.p[side], c = g.cpu[side], s = g.s, d = dir(side);
    const home = { x: -d * 3.2, y: 0 };
    if (g.phase === 'serve') {
        if (g.server === side && g.wait > 1.1) return { mx: 0, my: 0, a: rnd(g) < 0.5, b: true };
        return NO_PAD;
    }
    if (g.phase !== 'rally' || !s.live) return steer(me, home.x, home.y);
    if (s.last === side) {
        // our shot is out: back towards the middle, a little towards where it went
        c.swingAt = -1; c.shot = ''; c.leave = false; c.react = 0.12 + rnd(g) * 0.15;
        return steer(me, home.x, clamp(s.y * 0.3, -1, 1));
    }
    if (c.react > 0) { c.react -= dt; return steer(me, home.x, home.y); }
    const { path, land } = predict(s);
    if (!c.shot) {
        // judge it: let one go that lands out (mostly), else find where to meet it
        const out = !inside(g, land.x, land.y, 1 - side, false);
        // a hard one is hard to get back, and every shot of a long rally a little harder
        const speed = Math.hypot(s.vx, s.vy, s.vh);
        const miss = Math.min(0.6, 0.03 + g.rally * 0.01 + (speed > 14 ? 0.22 : 0));
        c.leave = out ? rnd(g) < 0.8 : rnd(g) < miss;
        const meet = path.find((q) => q.x * d < 0 && q.h < 2.6 && q.h > 0.3) ?? path.at(-1) ?? { x: land.x, y: land.y, h: 0.3, t: 1 };
        c.tx = meet.x; c.ty = meet.y; c.shot = meet.h > 2.1 && Math.abs(meet.x) < 5.8 && rnd(g) < 0.55 ? 'smash' : 'clear';
        if (Math.abs(meet.x) < 2.3 && meet.h < 1.7) c.shot = 'net';
        else if (c.shot === 'clear' && rnd(g) < 0.4) c.shot = 'drop';
    }
    if (c.leave) return steer(me, home.x, home.y);
    // stand a little behind and beside where it comes down, the racket's side
    const pad = steer(me, c.tx - d * 0.3, c.ty + 0.25 * d);
    const near = Math.hypot(s.x - me.x, s.y - me.y) < REACH * 0.95 && s.h > LOW && s.h < HIGH && s.x * d < 0;
    if (near && me.swing < 0) {
        const hard = c.shot === 'smash' || c.shot === 'clear';
        return { mx: pad.mx, my: pad.my, a: hard, b: !hard };
    }
    return pad;
}
function steer(p: Player, x: number, y: number): Pad {
    const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy);
    if (l < 0.12) return NO_PAD;
    const k = Math.min(1, l / 0.6);
    return { mx: (dx / l) * k, my: (dy / l) * k, a: false, b: false };
}

/** One step: the pads of the sides people play (null: the computer's). */
export function step(g: Game, pads: (Pad | null)[], dt: number) {
    g.events = [];
    if (g.phase === 'over') return;
    g.wait += dt;
    if (g.phase === 'point') {
        // the shuttle that ended the point falls to the floor
        if (g.s.h > 0) { fly(g.s, dt); if (g.s.h < 0) { g.s.h = 0; g.s.vx = g.s.vy = g.s.vh = 0; } }
        if (g.wait > 1.6) toServe(g);
        return;
    }
    for (let side = 0; side < 2; side++) {
        const human = g.humans[side] && pads[side];
        const pad = human ? pads[side]! : cpuThink(g, side, dt);
        const p = g.p[side], d = dir(side);
        const pressA = pad.a && !g.prevA[side], pressB = pad.b && !g.prevB[side];
        g.prevA[side] = pad.a; g.prevB[side] = pad.b;
        // moving: not while serving or receiving the serve
        const still = g.phase === 'serve';
        const top = human ? SPEED : CPU_SPEED, tx = still ? 0 : pad.mx * top, ty = still ? 0 : pad.my * top;
        const k = Math.min(1, ACCEL * dt / Math.max(0.01, Math.hypot(tx - p.vx, ty - p.vy) / top));
        p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k;
        p.x = clamp(p.x + p.vx * dt, d > 0 ? -HALF_L - 1.2 : 0.35, d > 0 ? -0.35 : HALF_L + 1.2);
        p.y = clamp(p.y + p.vy * dt, -HALF_WD - 1, HALF_WD + 1);
        if (Math.hypot(p.vx, p.vy) > 0.4) p.face = Math.atan2(p.vy, p.vx);
        else p.face += (Math.atan2(0, d) - p.face) * Math.min(1, dt * 4);
        if (p.swing >= 0) { p.swing += dt; if (p.swing > SWING + 0.15) p.swing = -1; }
        if ((pressA || pressB) && p.swing < 0) { p.swing = 0; p.hard = pressA; g.events.push({ k: 'swing', side }); }
        // a server who waits too long serves short by itself, so a game never stands still
        if (g.phase === 'serve' && side === g.server && p.swing < 0 && g.wait > SERVE_WAIT) { p.swing = 0; p.hard = false; g.events.push({ k: 'swing', side }); }
        // the serve: the server's swing sends it, high and deep (A) or low and short (B)
        if (g.phase === 'serve' && side === g.server && p.swing >= 0 && p.swing < 0.05) {
            const pl = servePlaces(g);
            let tx2 = dir(side) * (p.hard ? HALF_L - 0.6 : SHORT + 0.5), ty2 = pl.receiver.y * 0.9;
            if (!human) { tx2 += (rnd(g) - 0.5) * 0.6 * dir(side); ty2 += (rnd(g) - 0.5) * 0.5; }
            g.phase = 'rally'; g.wait = 0;
            g.s.h = 1.0;
            strike(g, side, 'serve', tx2, ty2);
            g.s.last = side;
            continue;
        }
        // a swing meets the shuttle: within reach, on our side, not our own shot
        const s = g.s;
        if (g.phase === 'rally' && s.live && s.last !== side && p.swing >= 0 && p.swing <= SWING && sideOf(s.x) === side) {
            if (Math.hypot(s.x - p.x, s.y - p.y) <= REACH && s.h > LOW && s.h < HIGH) {
                const c = chooseShot(g, side, p.hard, pad.mx, pad.my, !human);
                strike(g, side, c.shot, c.tx, c.ty);
                p.swing = SWING + 0.01;
            }
        }
    }
    if (g.phase === 'serve') {
        holdShuttle(g);
        return;
    }
    // the shuttle
    const s = g.s;
    if (!s.live) return;
    const px = s.x, ph = s.h;
    fly(s, dt);
    if (Math.sign(px) !== Math.sign(s.x) && px !== 0) {
        const hAt = ph + (s.h - ph) * (px / (px - s.x));
        if (hAt < NET_H && Math.abs(s.y) < HALF_WD + 0.1) {
            // into the net: it drops on the side it came from, a point to the other
            s.x = px; s.vx = 0; s.vy *= 0.2; s.vh = Math.min(0, s.vh);
            g.events.push({ k: 'net' });
            s.live = false;
            point(g, 1 - s.last, 'net');
            return;
        }
    }
    if (s.h <= 0) {
        s.h = 0;
        const serve = g.rally === 1;
        const ok = inside(g, s.x, s.y, s.last, serve);
        g.events.push({ k: 'land', inside: ok });
        point(g, ok ? s.last : 1 - s.last, ok ? 'in' : serve ? 'serve' : 'out');
    }
}
