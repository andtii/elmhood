// How the bike moves, a hundred and twenty times a second: pedals, brakes and turns on whatever carries it, flies off
// ramps, spins and flips, slides on its pegs along rails, and falls when it comes down wrong. Pure: it is given the
// level (level.ts) and what the hands do, and tells what happened.
import { LIFT, LOWLIFT, Z, floorOf, placeAt, type Hit, type Level, START } from './level.ts';
import { TRICKS, flown, type Trick } from './tricks.ts';

export const DT = 1 / 120, G = 14.5;
export type Input = { /** -1 left .. 1 right */ steer: number; /** 1 pedals, in the air forward; -1 brakes, in the air back */ lean: number; jump: boolean; trick: Trick | null };
export const NO_INPUT: Input = { steer: 0, lean: 0, jump: false, trick: null };
export type Event =
    | { type: 'takeoff'; pop: number } | { type: 'land'; hard: number; got: [string, number][]; air: number } | { type: 'crash'; why: 'hard' | 'sideways' | 'over' | 'trick' | 'wall' }
    | { type: 'trick'; trick: Trick } | { type: 'grind'; pipe: boolean } | { type: 'off'; long: number } | { type: 'bump'; k: number } | { type: 'up' } | { type: 'lift'; to: number } | { type: 'shaft' } | { type: 'there' };
export type Rider = {
    x: number; y: number; z: number; /** in the air */ vx: number; vy: number; vz: number;
    /** 0 looks along +z, more is to the left */ yaw: number; /** along the ground, backwards is less than 0 */ v: number;
    gx: number; gz: number; air: boolean; airT: number; /** round and over since the wheels left the ground (rad) */ spin: number; flip: number; spinV: number; flipV: number; /** the nose's rise, flips not counted */ pitch: number;
    /** the stick has been let go since take-off, so what it does now is meant */ free: boolean; vert: boolean;
    charge: number; held: boolean; trick: Trick | null; trickT: number; /** the trick's button as it was: each press is one trick, however long it is held */ asked: Trick | null; /** hands are off for as long as the button is down */ holding: boolean; made: [string, number][];
    rail: number; railV: number; railAt: number; railT: number; railWait: number; /** which way it stands to the rail */ railSide: 1 | -1;
    down: number; /** it came down backwards: how much of the turn about is left to see */ about: number;
    lean: number; pedal: number; still: number; lift: { from: number; to: number; t: number; /** from the wing's far end: up into the dark there, and out of the dark by the office */ far: boolean } | null; lifted: boolean;
    safe: { x: number; y: number; z: number; yaw: number }; safeT: number; /** what the wheels last stood on */ on: Hit['b'];
};
export function newRider(at: { x: number; y: number; z: number; yaw: number } = START): Rider {
    return { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, yaw: at.yaw, v: 0, gx: 0, gz: 0, air: false, airT: 0, spin: 0, flip: 0, spinV: 0, flipV: 0, pitch: 0, free: false, vert: false, charge: 0, held: false, trick: null, trickT: 0, asked: null, holding: false, made: [], rail: -1, railV: 0, railAt: 0, railT: 0, railWait: 0, railSide: 1, down: 0, about: 0, lean: 0, pedal: 0, still: 0, lift: null, lifted: false, safe: { ...at }, safeT: 0, on: null };
}
const TAU = Math.PI * 2, wrap = (a: number) => a - Math.round(a / TAU) * TAU, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const speedOf = (r: Rider) => (r.air ? Math.hypot(r.vx, r.vy, r.vz) : r.rail >= 0 ? Math.abs(r.railV) : Math.abs(r.v));
const MAX = 11.5, TOP = 24, /** how far over a thing the wheels climb */ STEP = 0.32, TALL = 1.5, R = 0.38;
/** What a landing bears: straight into the ground (m/s), and how crooked (rad). */
const HARD = 16.5, CROOKED = 1.0;
const hit: Hit = { h: 0, gx: 0, gz: 0, b: null };

/** Whether a wheel's breadth round (x, z) is free. */
function free(l: Level, x: number, z: number, y: number, up = STEP): boolean { return !l.solid(x, z, y, up, TALL) && !l.solid(x + R, z, y, up, TALL, true) && !l.solid(x - R, z, y, up, TALL, true) && !l.solid(x, z + R, y, up, TALL, true) && !l.solid(x, z - R, y, up, TALL, true); }

export function crash(r: Rider, why: Extract<Event, { type: 'crash' }>['why'], ev: Event[]) {
    if (r.down > 0) return;
    if (!r.air) { const f = r.rail >= 0 ? r.railV : r.v; r.vx = Math.sin(r.yaw) * f; r.vz = Math.cos(r.yaw) * f; r.vy = 1; }
    r.down = 1.7; r.air = true; r.rail = -1; r.trick = null; r.made = []; r.charge = 0; ev.push({ type: 'crash', why });
}
/** Up again where one last rode well. */
export function rise(r: Rider, ev?: Event[]) { const s = r.safe; Object.assign(r, { ...newRider(s), lifted: r.lifted, safe: s }); ev?.push({ type: 'up' }); }

function takeoff(r: Rider, pop: number, ev: Event[]) {
    const f = r.gx * Math.sin(r.yaw) + r.gz * Math.cos(r.yaw), L = Math.hypot(1, f), s = Math.sin(r.yaw), c = Math.cos(r.yaw), v = r.v + 0;
    r.vx = (s * v) / L; r.vy = (f * v) / L; r.vz = (c * v) / L; r.pitch = Math.atan(f) * (v < 0 ? -1 : 1); r.air = true; r.airT = 0; r.spin = r.flip = r.spinV = r.flipV = 0; r.free = false; r.made = []; r.vert = false;
    if (pop) { const n = 1 / Math.hypot(1, r.gx, r.gz); r.vy += pop * (0.45 + 0.55 * n); r.vx -= r.gx * n * pop * 0.3; r.vz -= r.gz * n * pop * 0.3; r.y += 0.02; }
    ev.push({ type: 'takeoff', pop });
}

export function step(l: Level, r: Rider, inp: Input, ev: Event[], dt = DT) {
    r.railWait = Math.max(0, r.railWait - dt); r.about *= Math.exp(-9 * dt);
    if (r.lift) { ride(r, dt, ev); return; }
    if (r.down > 0) { fallen(l, r, dt, ev); return; }
    // the hop: held it gathers, let go it springs
    const let_go = r.held && !inp.jump; if (inp.jump && !r.air) r.charge = Math.min(1, r.charge + dt / 0.32); r.held = inp.jump;
    const pop = let_go && !r.air ? 4.4 + 2.5 * r.charge : 0; if (!inp.jump) r.charge = Math.max(0, r.charge - dt * 6);
    if (r.rail >= 0) grind(l, r, inp, pop, dt, ev); else if (r.air) { if (!inp.trick) r.asked = null; fly(l, r, inp, dt, ev); } else { r.asked = null; roll(l, r, inp, pop, dt, ev); }
}

function roll(l: Level, r: Rider, inp: Input, pop: number, dt: number, ev: Event[]) {
    const s = Math.sin(r.yaw), c = Math.cos(r.yaw), f = r.gx * s + r.gz * c, L = Math.hypot(1, f), side = r.gx * c - r.gz * s; // (side: the rise to the left)
    let v = r.v; const a = Math.abs(v);
    if (inp.lean > 0.15) { if (v < MAX) v += Math.min(MAX - v, (7.6 * (1 - Math.max(0, v) / (MAX * 1.35)) + (v < 2 ? 2.5 : 0)) * inp.lean * dt); r.pedal += Math.max(1.5, v) * dt * 1.55; }
    else if (inp.lean < -0.25) v = v > 0.1 ? Math.max(0, v - 13 * dt) : Math.max(-2.2, v - 4 * dt);
    v -= (G * f / L) * dt; v -= Math.sign(v) * Math.min(Math.abs(v), (0.16 + 0.0045 * v * v) * dt); v = clamp(v, -14, TOP);
    // turning: quick when slow, wide at speed; a slope turns one downhill
    const rate = (a < 1.2 ? 1.5 + a : 3.2 / (1 + Math.max(0, a - 5) * 0.045)) * (v < -0.3 ? -1 : 1); r.yaw -= inp.steer * rate * dt; r.yaw -= clamp((side / Math.hypot(1, side)) * G / Math.max(3.5, a), -3, 3) * 0.55 * Math.sign(v || 1) * dt;
    r.lean += (clamp(inp.steer * rate * a * 0.055, -0.62, 0.62) - r.lean) * (1 - Math.exp(-9 * dt)); r.v = v;
    // rolling backwards and off again: the bike is turned about, not ridden blind
    if (v < -3) { r.yaw += Math.PI; r.v = -v; r.about += Math.PI; return; }
    if (pop) { takeoff(r, pop, ev); return; }
    const nx = r.x + (s * v / L) * dt, nz = r.z + (c * v / L) * dt, up = STEP + R * Math.min(2.6, Math.hypot(r.gx, r.gz)); // (on a steep curve the lip ahead is no wall)
    const both = !free(l, nx, nz, r.y, up), bx = both && !free(l, nx, r.z, r.y, up), bz = both && !free(l, r.x, nz, r.y, up);
    if (both) {
        const sx = bx || !bz, sz = bz || !bx, into = sx && sz ? 1 : sx ? Math.abs(s) : Math.abs(c);
        if (into * a > 15.5) { crash(r, 'wall', ev); return; }
        if (into * a > 1.5) ev.push({ type: 'bump', k: into * a / 14 });
        if (into > 0.8) { r.v = -v * 0.22; return; }
        // along the wall: the nose follows it
        r.v = v * (1 - into * 0.5 * Math.min(1, dt * 30)); const along = sx ? (c >= 0 ? 0 : Math.PI) : s >= 0 ? Math.PI / 2 : -Math.PI / 2; r.yaw += clamp(wrap(along - r.yaw), -6 * dt, 6 * dt);
        if (!sx) r.x = nx; else if (!sz) r.z = nz;
    } else { r.x = nx; r.z = nz; }
    const vy = (f * v) / L, want = r.y + vy * dt - 0.5 * G * dt * dt, pg = Math.atan(f); l.ground(r.x, r.z, r.y, STEP, hit);
    if (hit.b?.belt) { const k = hit.b.belt * dt; if (free(l, r.x + k, r.z, r.y)) r.x += hit.b.dir === 1 ? k : 0; }
    if (hit.h < want - 0.0045 || !hit.b) {
        takeoff(r, 0, ev); r.vy -= G * dt; r.y = want;
        // off the lip of a quarterpipe one comes down where one went up
        if (r.on?.quarter && Math.abs(f) > 1.1) { const d = r.on.dir, k = 0.75; r.vert = true; const o = d % 2 ? 'vx' : 'vz', w = d === 0 || d === 1 ? 1 : -1; r[o] = -w * k; }
        return;
    }
    r.y = hit.h; r.gx = hit.gx; r.gz = hit.gz; r.on = hit.b; const ng = Math.atan(r.gx * s + r.gz * c), kink = ng - pg; if (kink > 0.12) { if (r.v > 0) r.v *= Math.cos(Math.min(1.2, kink)); } r.pitch = ng;
    // somewhere good to stand up again
    if ((r.safeT += dt) > 0.4 && hit.gx === 0 && hit.gz === 0 && Math.abs(r.y - floorOf(placeAt(r.y, r.z))) < 0.05 && a > 1) { r.safeT = 0; r.safe = { x: r.x, y: r.y, z: r.z, yaw: r.yaw }; }
    // the lift goes when one stands in it
    const low = r.x > LOWLIFT.x0 && r.x < LOWLIFT.x1 && r.z > LOWLIFT.z0 + 0.6, inLift = low || r.x > LIFT.x0 && r.x < LIFT.x1 && r.z > LIFT.z0 + (r.y < -1 ? 0 : 0.6) && r.z < LIFT.z1 + 0.2; if (!inLift) { r.lifted = false; r.still = 0; } else if (!r.lifted) { r.still = a < 2 ? r.still + dt : 0; if (r.still > 0.35) { const to = r.y > 3 * 7.5 - 1 ? 0 : 3 * 7.5; r.lift = { from: r.y, to, t: 0, far: low }; r.lifted = true; r.v = 0; r.still = 0; ev.push({ type: 'lift', to }); } }
}

function ride(r: Rider, dt: number, ev: Event[]) {
    if (r.lift!.far) { farUp(r, dt, ev); return; }
    const q = r.lift!, long = Math.abs(q.to - q.from) / 8.5 + 0.8; q.t += dt; const k = clamp(q.t / long, 0, 1), e = k * k * (3 - 2 * k); r.y = q.from + (q.to - q.from) * e;
    // it turns about on the way, and rolls out the right way
    r.yaw += wrap(Math.PI - r.yaw) * (1 - Math.exp(-3 * dt)); r.x += ((LIFT.x0 + LIFT.x1) / 2 - r.x) * (1 - Math.exp(-3 * dt)); r.z += (18 - r.z) * (1 - Math.exp(-3 * dt));
    if (k >= 1) { r.y = q.to; r.lift = null; r.yaw = Math.PI; r.v = 2.5; r.gx = r.gz = r.pitch = 0; ev.push({ type: 'there' }); }
}

/** How long the way from the wing's far end takes (s), and how high the cage is seen to go at either end. */
const FAR = 3.4, SEEN = 6;
function farUp(r: Rider, dt: number, ev: Event[]) {
    const q = r.lift!, was = q.t / FAR; q.t += dt; const k = clamp(q.t / FAR, 0, 1), over = k >= 0.5, u = over ? LIFT : LOWLIFT; if (over && was < 0.5) { r.x = (LIFT.x0 + LIFT.x1) / 2; r.z = 18; r.yaw = Math.PI; ev.push({ type: 'shaft' }); }
    r.x += ((u.x0 + u.x1) / 2 - r.x) * (1 - Math.exp(-3 * dt)); r.z += ((u.z0 + u.z1) / 2 + 0.4 - r.z) * (1 - Math.exp(-3 * dt)); r.y = over ? q.to - SEEN * (2 - 2 * k) ** 2 : q.from + SEEN * (2 * k) ** 2; r.yaw += wrap(Math.PI - r.yaw) * (1 - Math.exp(-3 * dt));
    if (k >= 1) { r.y = q.to; r.lift = null; r.yaw = Math.PI; r.v = 2.5; r.gx = r.gz = r.pitch = 0; ev.push({ type: 'there' }); }
}
/** How dark it is in the shaft (0..1). */
export const shaftDark = (r: Rider) => (r.lift?.far ? clamp(1.35 - Math.abs(r.lift.t / FAR - 0.5) * 5, 0, 1) : 0);

function fly(l: Level, r: Rider, inp: Input, dt: number, ev: Event[]) {
    r.airT += dt; if (Math.abs(inp.lean) < 0.3 || inp.lean < -0.3) r.free = true;
    // round and over, as long as one asks for it; else it straightens itself out for the landing
    const turnTo = Math.atan2(r.vx, r.vz), fast = Math.hypot(r.vx, r.vz) > 1.2;
    const sx = Math.abs(inp.steer) > 0.25 ? inp.steer : 0, sy = r.free && Math.abs(inp.lean) > 0.35 ? inp.lean : 0;
    if (sx) r.spinV += (-sx * 7.4 - r.spinV) * (1 - Math.exp(-7 * dt));
    else { const e = r.vert && Math.abs(r.spin) < 2.2 ? wrap(turnTo - r.yaw) : fast ? wrap(2 * (turnTo - r.yaw)) / 2 : 0; r.spinV += (clamp(e * 5.5, -6, 6) - r.spinV) * (1 - Math.exp(-9 * dt)); }
    if (sy) r.flipV += (sy * 7.2 - r.flipV) * (1 - Math.exp(-7 * dt)); else { const e = wrap(-r.flip); r.flipV += (clamp(e * 5, -6.5, 6.5) - r.flipV) * (1 - Math.exp(-8 * dt)); }
    r.yaw += r.spinV * dt; r.spin += r.spinV * dt; r.flip += r.flipV * dt; r.lean *= Math.exp(-4 * dt);
    // hands and frame
    if (!r.trick && inp.trick && inp.trick !== r.asked && r.airT > 0.04) { r.asked = inp.trick; r.trick = inp.trick; r.trickT = 0; r.holding = true; ev.push({ type: 'trick', trick: inp.trick }); }
    if (r.trick) {
        const k = TRICKS[r.trick]; if (r.trick === 'hands') { if (inp.trick !== 'hands') r.holding = false; r.trickT = r.holding ? Math.min(0.5, r.trickT + dt / k.time) : r.trickT + (dt / k.time) * 1.6; if (r.holding && r.trickT >= 0.5) r.railT += dt; }
        else r.trickT += dt / k.time;
        if (r.trickT >= 1) { r.made.push([k.name, k.points + (r.trick === 'hands' ? Math.round(Math.min(1.5, r.railT) * 300) : 0)]); r.railT = 0; r.trick = null; r.trickT = 0; }
    }
    r.vy -= G * dt; const nx = r.x + r.vx * dt, nz = r.z + r.vz * dt, ny = r.y + r.vy * dt;
    if (!free(l, nx, nz, r.y, 0.2)) { const bx = !free(l, nx, r.z, r.y, 0.2), bz = !free(l, r.x, nz, r.y, 0.2), k = Math.hypot(bx ? r.vx : 0, bz ? r.vz : 0); if (k > 1.5) ev.push({ type: 'bump', k: k / 14 }); if (k > 15) { crash(r, 'wall', ev); return; } if (bx || !bz) r.vx *= -0.25; else r.x = nx; if (bz || !bx) r.vz *= -0.25; else r.z = nz; } else { r.x = nx; r.z = nz; }
    // the ceiling
    if (r.vy > 0 && l.solid(r.x, r.z, ny, TALL - 0.1, TALL)) r.vy = 0; else r.y = ny;
    r.pitch += (clamp(Math.atan2(r.vy, Math.max(4, Math.hypot(r.vx, r.vz))) * 0.55, -0.6, 0.7) - r.pitch) * (1 - Math.exp(-2.6 * dt));
    if (r.railWait <= 0 && r.airT > 0.05) { catchRail(l, r, ev); if (r.rail >= 0) return; }
    l.ground(r.x, r.z, Math.max(r.y, r.y - r.vy * dt), 0.12, hit); if (r.y > hit.h || !hit.b) { if (r.y < -30) rise(r, ev); return; }
    land(r, ev);
}

function land(r: Rider, ev: Event[]) {
    const n = 1 / Math.hypot(1, hit.gx, hit.gz), into = -(r.vy - r.vx * hit.gx - r.vz * hit.gz) * n; r.y = hit.h; r.on = hit.b;
    if (into > HARD) { crash(r, 'hard', ev); return; }
    const over = wrap(r.flip); if (Math.abs(over) > CROOKED) { crash(r, 'over', ev); return; }
    if (r.trick && r.trickT > 0.14 && r.trickT < 0.84) { crash(r, 'trick', ev); return; }
    if (r.trick && r.trickT >= 0.84) r.made.push([TRICKS[r.trick].name, TRICKS[r.trick].points]);
    // what is left of the speed runs along the ground
    const tx = r.vx - hit.gx * n * into, tz = r.vz - hit.gz * n * into, ty = r.vy + n * into, along = Math.hypot(tx, tz, ty); const flat = Math.hypot(tx, tz);
    if (flat > 2.2) {
        const e = wrap(r.yaw - Math.atan2(tx, tz)), back = Math.PI - Math.abs(e);
        if (Math.abs(e) > CROOKED && back > CROOKED) { crash(r, 'sideways', ev); return; }
        if (Math.abs(e) > CROOKED) { r.yaw += Math.PI; r.about += Math.PI; }
        r.yaw -= wrap(r.yaw - Math.atan2(tx, tz)) * 0.8; r.v = along * (0.97 - 0.12 * Math.min(Math.abs(e), back)) * (1 - 0.18 * Math.min(1, Math.max(0, into - 7) / 8));
    } else { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); r.v = tx * s + tz * c; }
    const got = r.airT > 0.22 ? [...r.made, ...flown(r.spin - (r.vert && Math.abs(r.spin) < 4 ? r.spin : 0), r.flip, r.airT)] : [], air = r.airT;
    r.air = false; r.gx = hit.gx; r.gz = hit.gz; r.trick = null; r.trickT = 0; r.made = []; r.spin = r.flip = r.spinV = r.flipV = 0; r.pitch = Math.atan(r.gx * Math.sin(r.yaw) + r.gz * Math.cos(r.yaw)); if (r.v > 20) r.v = 20;
    if (air > 0.08) ev.push({ type: 'land', hard: Math.max(0, into), got, air });
}

function catchRail(l: Level, r: Rider, ev: Event[]) {
    if (r.vy > 1.2 || r.trick && r.trickT > 0.14 && r.trickT < 0.84 || Math.abs(wrap(r.flip)) > CROOKED) return;
    for (let i = 0; i < l.rails.length; i++) {
        const q = l.rails[i]!, dx = q.bx - q.ax, dz = q.bz - q.az, L = Math.hypot(dx, dz), t = ((r.x - q.ax) * dx + (r.z - q.az) * dz) / L; if (t < 0.1 || t > L - 0.3) continue;
        const off = ((r.x - q.ax) * dz - (r.z - q.az) * dx) / L; if (Math.abs(off) > 0.62) continue;
        const y = q.ay + ((q.by - q.ay) * t) / L; if (r.y < y - 0.42 || r.y > y + 0.16) continue;
        const v = (r.vx * dx + r.vz * dz) / L, flat = Math.hypot(r.vx, r.vz); if (Math.abs(v) < 2.5 || Math.abs(v) < flat * 0.62) continue;
        r.rail = i; r.railAt = t; r.railV = v * 0.98 + Math.sign(v) * 0.4; r.railT = 0; r.railSide = Math.cos(r.yaw - Math.atan2(dx, dz)) * v >= 0 ? 1 : -1; r.air = false; r.flip = r.flipV = 0; r.trick = null; r.charge = 0; r.held = false;
        r.made.push(...flown(r.vert ? 0 : r.spin, 0, r.airT).filter(([n]) => n !== 'Stor luft')); ev.push({ type: 'grind', pipe: q.pipe }); return;
    }
}

function grind(l: Level, r: Rider, inp: Input, pop: number, dt: number, ev: Event[]) {
    const q = l.rails[r.rail]!, dx = q.bx - q.ax, dz = q.bz - q.az, L = Math.hypot(dx, dz), m = (q.by - q.ay) / L, w = Math.sign(r.railV); r.railT += dt; r.railV -= G * m * dt + w * 0.35 * dt; r.railAt += r.railV * dt;
    const k = 1 - Math.exp(-14 * dt), x = q.ax + (dx * r.railAt) / L, z = q.az + (dz * r.railAt) / L, y = q.ay + m * r.railAt - 0.2; r.x += (x - r.x) * k; r.z += (z - r.z) * k; r.y += (y - r.y) * k;
    const to = Math.atan2(dx * w, dz * w) + (r.railSide < 0 ? Math.PI : 0); r.yaw += wrap(to - r.yaw) * (1 - Math.exp(-10 * dt)); r.pitch += (0 - r.pitch) * k; r.lean += (Math.sin(r.railT * 7) * 0.08 - inp.steer * 0.12 - r.lean) * k;
    const end = r.railAt < 0 || r.railAt > L || Math.abs(r.railV) < 1;
    if (!end && !pop) return;
    const long = Math.abs(r.railV) * r.railT, made = r.made; ev.push({ type: 'off', long }); r.rail = -1; r.railWait = 0.32;
    r.vx = (dx / L) * r.railV; r.vz = (dz / L) * r.railV; r.vy = pop ? pop : 1.1; if (pop) { r.vx += inp.steer * -Math.cos(Math.atan2(r.vx, r.vz)) * 2; r.vz += inp.steer * Math.sin(Math.atan2(r.vx, r.vz)) * 2; } r.y += 0.24; r.air = true; r.airT = 0; r.spin = r.flip = r.spinV = r.flipV = 0; r.free = false; r.vert = false; r.railT = 0; r.made = [...made, [q.pipe ? 'Grind' : 'Kantgrind', 100 + Math.round(long * 30)]]; r.airT = 0.2;
    ev.push({ type: 'takeoff', pop });
}

function fallen(l: Level, r: Rider, dt: number, ev: Event[]) {
    r.down -= dt; r.vy -= G * dt; const nx = r.x + r.vx * dt, nz = r.z + r.vz * dt; if (free(l, nx, nz, r.y, 0.4)) { r.x = nx; r.z = nz; } else { r.vx *= -0.3; r.vz *= -0.3; }
    r.y += r.vy * dt; l.ground(r.x, r.z, r.y, 0.9, hit); if (hit.b && r.y <= hit.h) { r.y = hit.h; r.vy = r.vy < -4 ? -r.vy * 0.2 : 0; const k = Math.exp(-2.6 * dt); r.vx *= k; r.vz *= k; }
    r.flip += (r.flipV || 3) * dt * Math.min(1, r.down); if (r.down <= 0) rise(r, ev);
}
export const inWing = (r: Rider) => r.z > Z;
