// Riding Paradisfjället (course.ts): a snowboard or skis on the snow, carving, tucking and braking;
// a charged jump, spins, flips and grabs in the air; landing them or falling; grinding rails and boxes;
// rings for speed; a meter that tricks fill and boost spends, and when full a turbo. Arcade numbers,
// not a simulation. Pure: the same input gives the same run, so it is tested by riding it.
import { FINISH, RAILS, RINGS, START, groundAt, mid, normalAt, railEnds, sectionAt, widthAt, worldOf } from './course.ts';

export type Gear = 'board' | 'ski';
/** What the rider holds this step: steer -1 (left) .. 1, pitch -1 (back) .. 1 (front), a grab 0..4. */
export type Input = { steer: number; pitch: number; tuck: boolean; brake: boolean; jump: boolean; grab: number; boost: boolean };
export const NO_INPUT: Input = { steer: 0, pitch: 0, tuck: false, brake: false, jump: false, grab: 0, boost: false };

export type Event =
    | { type: 'trick'; name: string; points: number }
    | { type: 'bank'; points: number; mult: number; names: string[] }
    | { type: 'crash' }
    | { type: 'land'; hard: number }
    | { type: 'takeoff' }
    | { type: 'grind'; on: boolean; kind: 'rail' | 'box' }
    | { type: 'ring' }
    | { type: 'turbo' }
    | { type: 'section'; name: string }
    | { type: 'finish'; time: number; score: number };

type Grind = { i: number; t: number; dir: 1 | -1; v: number; time: number };
export type Combo = { points: number; mult: number; names: string[]; quiet: number };

export type Rider = {
    gear: Gear;
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    /** where the board (the skis) points on the snow, as the town's yaw: facing (-sin, -cos) */
    yaw: number;
    /** riding backwards (after landing a half turn) */
    switch: boolean;
    air: boolean; airT: number;
    /** in the air: how far round (rad, + to the right) and over (rad, + forwards) one has turned */
    spin: number; spinV: number; flip: number; flipV: number;
    /** the grab held now (0 none) and how long each was held this jump */
    grab: number; grabT: number[];
    /** how long the jump has been held down (s), on the ground */
    charge: number; held: boolean;
    grind: Grind | null;
    /** fallen: seconds until one is up again */
    crashT: number;
    /** 0..100: tricks fill it, boost spends it; full it starts the turbo (seconds left) */
    meter: number; turbo: number;
    score: number; combo: Combo; best: number; bestName: string;
    rings: boolean[];
    section: string;
    t: number; started: boolean; finished: number | null;
};

export const G = 14;
const MU = 0.022, DRAG = 0.003, TUCK_DRAG = 0.0016, BRAKE_MU = 0.42, MAX = 62;
const BOOST_ACC = 15, BOOST_COST = 20, TURBO_S = 10;
const SPIN = 2 * Math.PI * 1.9, FLIP = 2 * Math.PI * 1.4;
/** Out of the gate (m/s), and how much harder a kicker's lip throws one up than the snow alone. */
const PUSH = 13, LIP = 1.3;
const COMBO_GAP = 2.2;
export const GRABS: Record<Gear, string[]> = {
    board: ['', 'Indy', 'Melon', 'Method', 'Nosegrab'],
    ski: ['', 'Mute', 'Safety', 'Japan', 'Tailgrab'],
};
const SPIN_POINTS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500];

const railsW = RAILS.map((r) => {
    const { a, b } = railEnds(r);
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    return { kind: r.kind, a, b, len, ux: dx / len, uy: dy / len, uz: dz / len, sMin: Math.min(r.a[0], r.b[0]) - 2, sMax: Math.max(r.a[0], r.b[0]) + 2 };
});
const ringsW = RINGS.map((g) => { const [x, y, z] = worldOf(g.s, g.d, g.h); return { x, y, z, s: g.s, r: g.r }; });

/** Which way the run goes down at `s` (yaw). */
export function downhill(s: number): number {
    const dx = mid(s + 2) - mid(s - 2);
    return Math.atan2(-dx, 4);
}

export function newRider(gear: Gear): Rider {
    const s = START, x = mid(s);
    return {
        gear, x, y: groundAt(x, -s), z: -s, vx: 0, vy: 0, vz: 0, yaw: downhill(s), switch: false,
        air: false, airT: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, grab: 0, grabT: [0, 0, 0, 0, 0],
        charge: 0, held: false, grind: null, crashT: 0, meter: 30, turbo: 0,
        score: 0, combo: { points: 0, mult: 0, names: [], quiet: 0 }, best: 0, bestName: '',
        rings: RINGS.map(() => false), section: sectionAt(s).name, t: 0, started: false, finished: null,
    };
}

export const speedOf = (r: Rider) => Math.hypot(r.vx, r.vy, r.vz);
const nearest = (a: number, k: number) => Math.abs(a - Math.round(a / k) * k);

/** The name and worth of a trick from the air just landed. */
export function trickOf(r: Pick<Rider, 'gear' | 'spin' | 'flip' | 'grabT' | 'airT'>): { name: string; points: number } {
    const halves = Math.round(Math.abs(r.spin) / Math.PI), flips = Math.round(r.flip / (2 * Math.PI));
    const parts: string[] = [];
    let points = 0;
    if (flips) {
        const n = Math.abs(flips), word = flips > 0 ? 'frontflip' : 'backflip';
        parts.push(n === 1 ? word[0]!.toUpperCase() + word.slice(1) : `${n === 2 ? 'Dubbel' : n === 3 ? 'Trippel' : `${n}x`} ${word}`);
        points += 600 * n + 200 * (n - 1);
    }
    if (halves) { parts.push(String(halves * 180)); points += SPIN_POINTS[Math.min(halves, SPIN_POINTS.length - 1)]! + Math.max(0, halves - 8) * 600; }
    // the grab held longest names it; every grab held counts
    let top = 0;
    for (let g = 1; g < r.grabT.length; g++) if (r.grabT[g]! > 0.12) { points += 120 + Math.round(300 * Math.min(2, r.grabT[g]!)); if (r.grabT[g]! > r.grabT[top]!) top = g; }
    if (top) parts.push(GRABS[r.gear][top]!);
    if (!parts.length) return r.airT > 0.7 ? { name: 'Air', points: Math.round(40 * r.airT) } : { name: '', points: 0 };
    points += Math.round(40 * r.airT);
    points = Math.round(points * (1 + 0.25 * (parts.length - 1)));
    return { name: parts.join(' '), points };
}

function addTrick(r: Rider, name: string, points: number, out: Event[]) {
    if (!name || points <= 0) return;
    const p = r.turbo > 0 ? points * 2 : points;
    r.combo.points += p; r.combo.mult = Math.min(8, r.combo.mult + 1); r.combo.names.push(name); r.combo.quiet = 0;
    if (p > r.best) { r.best = p; r.bestName = name; }
    out.push({ type: 'trick', name, points: p });
    fill(r, p / 32, out);
}
function fill(r: Rider, n: number, out: Event[]) {
    r.meter = Math.min(100, r.meter + n);
    if (r.meter >= 100 && r.turbo <= 0) { r.turbo = TURBO_S; r.meter = 45; out.push({ type: 'turbo' }); }
}
function bank(r: Rider, out: Event[]) {
    const c = r.combo;
    if (c.points > 0) { const total = c.points * Math.max(1, c.mult); r.score += total; out.push({ type: 'bank', points: total, mult: c.mult, names: c.names.slice() }); }
    r.combo = { points: 0, mult: 0, names: [], quiet: 0 };
}

const n = { x: 0, y: 1, z: 0 };

/** One step of `dt` s. Returns what happened. */
export function step(r: Rider, inp: Input, dt: number): Event[] {
    const out: Event[] = [];
    if (r.finished !== null) { coast(r, dt); return out; }
    if (!r.started) return out;
    if (r.t === 0) { r.vx = -Math.sin(r.yaw) * PUSH; r.vz = -Math.cos(r.yaw) * PUSH; }   // out of the gate
    r.t += dt;
    if (r.turbo > 0) r.turbo = Math.max(0, r.turbo - dt);
    const s0 = -r.z;

    if (r.crashT > 0) crashed(r, dt);
    else if (r.grind) grinding(r, inp, dt, out);
    else if (r.air) flying(r, inp, dt, out);
    else onSnow(r, inp, dt, out);

    // the rings: through one's plane, inside it
    const s1 = -r.z;
    for (let i = 0; i < ringsW.length; i++) {
        const g = ringsW[i]!;
        if (r.rings[i] || !(s0 < g.s && s1 >= g.s)) continue;
        if (Math.hypot(r.x - g.x, r.y + 0.9 - g.y) < g.r + 0.4) {
            r.rings[i] = true;
            const v = speedOf(r) || 1, k = Math.min(MAX, v + 8) / v;
            r.vx *= k; r.vy *= k; r.vz *= k;
            fill(r, 16, out);
            out.push({ type: 'ring' });
        }
    }
    // the combo ends after a while on the snow without a trick
    if (!r.air && !r.grind && r.combo.points > 0) { r.combo.quiet += dt; if (r.combo.quiet > COMBO_GAP) bank(r, out); }
    const sec = sectionAt(s1).name;
    if (sec !== r.section) { r.section = sec; out.push({ type: 'section', name: sec }); }
    if (s1 >= FINISH) {
        bank(r, out);
        r.finished = r.t;
        out.push({ type: 'finish', time: r.t, score: r.score });
    }
    return out;
}

/** Past the line: slow down and stop. */
function coast(r: Rider, dt: number) {
    const k = Math.exp(-1.2 * dt);
    r.vx *= k; r.vz *= k; r.vy = 0;
    r.x += r.vx * dt; r.z += r.vz * dt; r.y = groundAt(r.x, r.z);
    r.air = false; r.grind = null;
}

function crashed(r: Rider, dt: number) {
    r.crashT -= dt;
    const k = Math.exp(-2.4 * dt);
    r.vx *= k; r.vz *= k;
    r.x += r.vx * dt; r.z += r.vz * dt;
    r.y = groundAt(r.x, r.z); r.vy = 0; r.air = false;
    if (r.crashT <= 0) {
        // up again, facing down the run; put back on it if one tumbled far off it
        const s = -r.z, w = widthAt(s) / 2 + 8;
        if (Math.abs(r.x - mid(s)) > w) r.x = mid(s) + Math.sign(r.x - mid(s)) * (w - 4);
        r.y = groundAt(r.x, r.z);
        r.yaw = downhill(s); r.switch = false;
        r.vx = -Math.sin(r.yaw) * 5; r.vz = -Math.cos(r.yaw) * 5;
        r.crashT = 0;
    }
}

function onSnow(r: Rider, inp: Input, dt: number, out: Event[]) {
    // the snow falls away ahead faster than one would follow it (a lip, a crest): off into the air as one goes
    if (r.y + r.vy * dt - groundAt(r.x + r.vx * dt, r.z + r.vz * dt) > 0.1 && speedOf(r) > 4) {
        takeoff(r, out);
        flying(r, inp, dt, out);
        return;
    }
    normalAt(r.x, r.z, n);
    // gravity along the slope
    r.vx += G * n.y * n.x * dt; r.vy += (-G + G * n.y * n.y) * dt; r.vz += G * n.y * n.z * dt;
    let sp = speedOf(r);
    // steer: slower turns at speed; skis turn a little sharper
    const turn = (r.gear === 'ski' ? 3.3 : 3.0) * (1.25 - 0.55 * Math.min(1, sp / 40));
    r.yaw -= inp.steer * turn * dt;
    // the board's direction on the snow, and the speed split along it and across it
    let hx = -Math.sin(r.yaw), hy = 0, hz = -Math.cos(r.yaw);
    const hn = hx * n.x + hy * n.y + hz * n.z;
    hx -= n.x * hn; hy -= n.y * hn; hz -= n.z * hn;
    const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
    let along = r.vx * hx + r.vy * hy + r.vz * hz;
    if (along < -1.5) {
        // going backwards: the board turns round (switch)
        r.yaw += Math.PI; r.switch = !r.switch; hx = -hx; hy = -hy; hz = -hz; along = -along;
    }
    let lx = r.vx - hx * along, ly = r.vy - hy * along, lz = r.vz - hz * along;
    const lat = Math.hypot(lx, ly, lz);
    // the edge grips: what slides across is mostly turned along (a carve), some is lost (a skid)
    // (never faster than before: the speed turned along is at most what was lost across)
    const grip = inp.brake ? 2.5 : 7, keep = Math.exp(-grip * dt), lost = lat * lat * (1 - keep * keep);
    lx *= keep; ly *= keep; lz *= keep;
    along = Math.sign(along || 1) * Math.sqrt(along * along + lost * (inp.brake ? 0.1 : 0.75));
    r.vx = hx * along + lx; r.vy = hy * along + ly; r.vz = hz * along + lz;
    // friction and the air
    sp = speedOf(r);
    const drag = inp.tuck && !inp.brake ? TUCK_DRAG : DRAG;
    const dec = MU * G * n.y * (inp.brake ? BRAKE_MU / MU : 1) + drag * sp * sp;
    const ns = Math.max(0, sp - dec * dt);
    if (sp > 0) { const k = ns / sp; r.vx *= k; r.vy *= k; r.vz *= k; }
    // boost: the meter, or the turbo
    if (inp.boost && (r.turbo > 0 || r.meter > 0) && ns < MAX) {
        r.vx += hx * BOOST_ACC * dt; r.vy += hy * BOOST_ACC * dt; r.vz += hz * BOOST_ACC * dt;
        if (r.turbo <= 0) r.meter = Math.max(0, r.meter - BOOST_COST * dt);
    }
    // the jump: held down it crouches, let go it pops
    if (inp.jump) { r.charge = Math.min(0.55, r.charge + dt); r.held = true; }
    else if (r.held) {
        const pop = 4.5 + r.charge * 8;
        r.vx += n.x * pop; r.vy += n.y * pop; r.vz += n.z * pop;
        r.held = false; r.charge = 0;
        takeoff(r, out);
        move(r, dt);
        return;
    }
    if (catchRail(r, out)) return;
    move(r, dt);
    const g = groundAt(r.x, r.z);
    if (r.y - g > 0.12) { takeoff(r, out); return; }
    r.y = g;
    // the snow rising under the board: along it, losing some speed when it is a wall
    normalAt(r.x, r.z, n);
    const vn = r.vx * n.x + r.vy * n.y + r.vz * n.z;
    if (vn < 0) {
        const v = speedOf(r) || 1, k = 1 - Math.min(0.45, (-vn / v) * 0.25);
        r.vx -= n.x * vn; r.vy -= n.y * vn; r.vz -= n.z * vn;
        r.vx *= k; r.vy *= k; r.vz *= k;
    }
}

function move(r: Rider, dt: number) { r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; }

function takeoff(r: Rider, out: Event[]) {
    r.air = true; r.airT = 0; r.spin = 0; r.spinV = 0; r.flip = 0; r.flipV = 0; r.grab = 0; r.grabT = [0, 0, 0, 0, 0];
    r.held = false; r.charge = 0;
    // out of a halfpipe's wall: straight up, so one comes down into it again
    const s = -r.z, d = r.x - mid(s);
    if (sectionAt(s).pipe && Math.abs(d) > 7.5 && r.vy > 2) r.vx = -Math.sign(d) * 0.8;
    // off a kicker's lip: thrown up harder than the snow alone would (arcade air)
    else if (r.vy > 1.5) r.vy *= LIP;
    out.push({ type: 'takeoff' });
}

function flying(r: Rider, inp: Input, dt: number, out: Event[]) {
    r.airT += dt;
    r.vy -= G * dt;
    // spins and flips come up to speed, and stop when let go
    const ease = (on: number) => 1 - Math.exp(-(on ? 9 : 20) * dt);
    r.spinV += (inp.steer * SPIN - r.spinV) * ease(inp.steer);
    r.flipV += (inp.pitch * FLIP - r.flipV) * ease(inp.pitch);
    r.spin += r.spinV * dt; r.flip += r.flipV * dt;
    r.grab = inp.grab;
    if (inp.grab > 0 && inp.grab < r.grabT.length) r.grabT[inp.grab]! += dt;
    // boost works in the air too, along the flight
    if (inp.boost && (r.turbo > 0 || r.meter > 0)) {
        const v = Math.hypot(r.vx, r.vz) || 1;
        r.vx += (r.vx / v) * BOOST_ACC * 0.5 * dt; r.vz += (r.vz / v) * BOOST_ACC * 0.5 * dt;
        if (r.turbo <= 0) r.meter = Math.max(0, r.meter - BOOST_COST * dt);
    }
    if (catchRail(r, out)) return;
    move(r, dt);
    const g = groundAt(r.x, r.z);
    if (r.y > g) return;
    land(r, g, out);
}

function land(r: Rider, g: number, out: Event[]) {
    r.y = g; r.air = false;
    normalAt(r.x, r.z, n);
    const vn = r.vx * n.x + r.vy * n.y + r.vz * n.z;
    r.vx -= n.x * vn; r.vy -= n.y * vn; r.vz -= n.z * vn;
    const hard = Math.max(0, -vn);
    // landed when the board points along or against the way one goes, and the feet are down
    const ok = nearest(r.spin, Math.PI) < 0.9 && nearest(r.flip, 2 * Math.PI) < 1.0;
    if (!ok) {
        r.crashT = 1.1;
        r.vx *= 0.5; r.vz *= 0.5; r.vy = 0;
        r.combo = { points: 0, mult: 0, names: [], quiet: 0 };
        out.push({ type: 'crash' });
        return;
    }
    const halves = Math.round(r.spin / Math.PI);
    if (halves % 2) r.switch = !r.switch;
    const hv = Math.hypot(r.vx, r.vz);
    if (hv > 0.5) r.yaw = Math.atan2(-r.vx, -r.vz);
    if (hard > 10) { r.vx *= 0.85; r.vy *= 0.85; r.vz *= 0.85; }
    const t = trickOf(r);
    addTrick(r, t.name, t.points, out);
    out.push({ type: 'land', hard });
    r.spin = 0; r.flip = 0; r.spinV = 0; r.flipV = 0; r.grab = 0;
}

/** Onto a rail or a box under the board, going along it. */
function catchRail(r: Rider, out: Event[]): boolean {
    const s = -r.z;
    for (let i = 0; i < railsW.length; i++) {
        const w = railsW[i]!;
        if (s < w.sMin || s > w.sMax) continue;
        const px = r.x - w.a[0], py = r.y - w.a[1], pz = r.z - w.a[2];
        const t = (px * w.ux + py * w.uy + pz * w.uz) / w.len;
        if (t < 0.02 || t > 0.97) continue;
        const cx = w.a[0] + w.ux * w.len * t, cy = w.a[1] + w.uy * w.len * t, cz = w.a[2] + w.uz * w.len * t;
        const side = Math.hypot(r.x - cx, r.z - cz), up = r.y - cy;
        if (side > (w.kind === 'box' ? 0.8 : 0.55) || up < -0.45 || up > 1.0) continue;
        const hv = Math.hypot(r.vx, r.vz), dot = (r.vx * w.ux + r.vz * w.uz) / (Math.hypot(w.ux, w.uz) || 1);
        if (hv < 3 || Math.abs(dot) < 0.6 * hv || (r.air && r.vy > 3)) continue;
        // the air's tricks so far count, and the board lands on it sideways or straight
        if (r.air) { const t2 = trickOf(r); addTrick(r, t2.name, t2.points, out); }
        r.air = false; r.spin = 0; r.flip = 0; r.spinV = 0; r.flipV = 0;
        r.grind = { i, t, dir: dot >= 0 ? 1 : -1, v: Math.max(4, Math.abs(dot) / Math.hypot(w.ux, w.uz)), time: 0 };
        r.x = cx; r.y = cy; r.z = cz;
        out.push({ type: 'grind', on: true, kind: w.kind });
        return true;
    }
    return false;
}

function grinding(r: Rider, inp: Input, dt: number, out: Event[]) {
    const g = r.grind!, w = railsW[g.i]!;
    // down a slope it speeds up, up one it slows; the rail rubs a little
    g.v += (-G * w.uy * g.dir - 0.6) * dt;
    g.v = Math.max(2, g.v);
    g.t += (g.v * g.dir * dt) / w.len;
    g.time += dt;
    fill(r, 6 * dt, out);
    const leave = (pop: number) => {
        r.grind = null;
        r.vx = w.ux * g.dir * g.v; r.vy = w.uy * g.dir * g.v + pop; r.vz = w.uz * g.dir * g.v;
        const name = (w.kind === 'box' ? 'Boxslide' : 'Railslide');
        addTrick(r, name, Math.round(150 + 260 * g.time), out);
        out.push({ type: 'grind', on: false, kind: w.kind });
        takeoff(r, out);
        r.yaw = Math.atan2(-r.vx, -r.vz);
    };
    const t = Math.min(1, Math.max(0, g.t));
    r.x = w.a[0] + w.ux * w.len * t; r.y = w.a[1] + w.uy * w.len * t; r.z = w.a[2] + w.uz * w.len * t;
    r.yaw = Math.atan2(-w.ux * g.dir, -w.uz * g.dir) + Math.PI / 2 * (r.gear === 'board' ? 1 : 0);
    if (inp.jump) { r.held = true; }
    else if (r.held) { r.held = false; leave(4.2); return; }
    if (g.t <= 0 || g.t >= 1) leave(1.2);
}

/** Puts the rider at the start again (keeps the gear). */
export function restart(r: Rider) { Object.assign(r, newRider(r.gear)); }
