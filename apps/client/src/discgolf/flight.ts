// How a disc flies (docs/design/games.md, "The flight"): lift along the disc's tilted up, drag,
// gravity and the roll that makes a disc turn and fade, all from its speed through the air (the
// throw's speed less the wind), so a headwind makes it turn more and a tailwind fade sooner, as real
// discs do. Its flight numbers (speed, glide, turn, fade: packages/protocol/src/discgolf.ts) set
// them: thrown slower than its own best speed, a disc turns less and fades sooner. A forehand rolls
// the other way; a putt flies straight. Then what it hits: the basket's chains catch it (or spit
// it out when it comes too hard off-centre, or clangs off the pole), a disc dropping onto the band
// slowly falls in; a trunk or a wall knocks it down; branches in a crown may stop it (a spruce more
// often than a birch, a bare one least); on the ground it skips when it comes in flat and fast,
// rolls away on its edge when it comes in steep, and otherwise skids, downhill on a slope; in
// water it is gone. Pure and deterministic, so every client that flies the same throw sees the same
// flight; the world is asked through `cast` (Rapier in the game, flat ground in the tests) and
// `around` (the trees' crowns and the water: around.ts).
import { armOf, CHAINS_HIGH, CHAINS_LOW, CHAINS_R, GOLF_LOST_MS, GOLF_TILT, TRAY_Y, type DiscSpec, type GolfWind, type ThrowStyle } from '@elmhood/protocol';

const G = 9.81;
/** The air on a golf disc: ½ ρ A / m (1.23 kg/m³, 0.0346 m², 0.175 kg), per (m/s)². */
const AIR = 0.122;
/** Lift and drag by the angle of attack α (radians): CL = CL0 + CLA α, CD = CD0 + CDA α²;
 *  CL0 from the glide, CD0 from the speed (a fast disc has a thin rim and little drag). */
const CLA = 1.9, CDA = 0.7;
export const cl0 = (s: DiscSpec) => 0.04 + 0.025 * s.glide;
export const cd0 = (s: DiscSpec) => 0.175 - 0.011 * s.speed;
/** Past this angle a disc stalls: no more lift. */
const STALL = 0.35;
/** A disc's own best speed through the air (m/s), from its speed number. */
export const bestSpeed = (s: DiscSpec) => 13 + s.speed;
/** How hard (rad/s per point) turn rolls it right while fast, and fade rolls it left as it slows. */
const TURN_K = 0.14, FADE_K = 0.4;
/** The softest release (m/s): a putt from two metres still reaches the chains. */
const SOFTEST = 4;
/** How far past a step (m) the chains are looked for: the basket's collider stands this far out of them. */
const REACH = 0.4;
/** Most a disc banks either way in flight (radians). */
const MAX_BANK = 1.3;
/** Skidding on the ground slows it this much (m/s²), plus a share of its speed each second. */
const SKID = 3.2, SKID_K = 1.4;
/** It lies still below this speed (m/s). */
const STILL = 0.15;
/** A surface this flat (normal's y) is ground the disc skids on; anything steeper knocks it back. */
const FLAT = 0.55;
/** Near the ground the wind is weaker: this share of it at the ground, all of it this high (m). */
const WIND_LOW = 0.45, WIND_HIGH = 14;
/** A skip: coming down flatter than SKIP_BANK and faster than SKIP_SPEED along the ground, at most
 *  SKIP_STEEP (rise over run) steep, it leaves the ground again with SKIP_KEEP of its speed. */
export const SKIP_BANK = (15 * Math.PI) / 180, SKIP_SPEED = 12, SKIP_STEEP = 0.4, SKIP_KEEP = 0.7, SKIP_UP = 0.35;
/** A roll-away: coming down banked more than ROLL_BANK and faster than ROLL_SPEED, it runs on its
 *  edge, leaning over LEAN_RATE a second, and falls flat at LEAN_FLAT from upright. */
export const ROLL_BANK = (35 * Math.PI) / 180, ROLL_SPEED = 5, LEAN_RATE = 0.6, LEAN_FLAT = (80 * Math.PI) / 180;
/** Rolling slows it this much (m/s²) plus a share of its speed a second: far less than skidding. */
const ROLL_DRAG = 0.55, ROLL_K = 0.16;
/** Through a crown: every CROWN_STEP metres in it, a branch with the crown's chance; a hit keeps
 *  CROWN_KEEP of its speed, turns it by up to CROWN_TURN either way and it falls. */
export const CROWN_STEP = 0.5, CROWN_KEEP = 0.35, CROWN_TURN = (40 * Math.PI) / 180;
/** The chains spit out a disc faster than SPIT_SPEED more than SPIT_OFF off the pole; it clangs off
 *  the pole (within POLE_OFF) faster than POLE_SPEED; slower than BAND_SPEED it drops in off the band. */
export const SPIT_SPEED = 11, SPIT_OFF = 0.18, POLE_OFF = 0.08, POLE_SPEED = 9, BAND_SPEED = 6;
/** The band on top of the chains: its height over the basket's ground and its radius (m). */
const BAND_Y = CHAINS_HIGH + 0.12, BAND_R = 0.45;

/** What the flight asks of the world: the first thing on the segment from (x, y, z) along unit (dx, dy, dz) within `len`. */
export type Cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number) => { t: number; nx: number; ny: number; nz: number } | null;

/** The basket of the hole: the foot of its pole. */
export type Basket = { x: number; y: number; z: number };

/** What else the flight asks of the world: `crown(x, y, z)` the chance (0..1) that CROWN_STEP metres
 *  of flight there meet a branch (0 outside every crown), `water(x, z)` whether that is open water. */
export type Around = { crown: (x: number, y: number, z: number) => number; water: (x: number, z: number) => boolean };

/** air: flying; drop: knocked down (no lift); skid: on the ground; roll: on its edge; rest: still;
 *  basket: caught; water: in the water (where it went in); lost: given up. */
export type Phase = 'air' | 'drop' | 'skid' | 'roll' | 'rest' | 'basket' | 'water' | 'lost';

export type Disc = {
    spec: DiscSpec;
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    /** + hyzer (the left side down: it curves left), − anhyzer. */
    bank: number;
    /** its nose's angle up (radians): it keeps it as it flies, so a falling disc meets the air from below and glides */
    nose: number;
    /** which way its spin rolls it: 1 a right-handed backhand, −1 a forehand, 0 a putt (no turn or fade) */
    hand: number;
    /** the wind it flies in (m/s, the way it blows), and the ground's height where it was thrown */
    wx: number; wz: number; ground: number;
    /** seconds since it left the hand */
    t: number;
    phase: Phase;
    /** rolling: how far it leans from upright (radians), and which way it curls (+1 left) */
    lean: number; curl: number;
    /** metres flown inside crowns since the last branch check */
    run: number;
    /** the slope under it: gravity's pull along the ground (m/s², x and z) */
    sx: number; sz: number;
};

/** The way a wind blows (m/s along x and z) from its speed and the degrees it comes from. */
export function windVector(w: GolfWind | null): { x: number; z: number } {
    if (!w || !(w.v > 0)) return { x: 0, z: 0 };
    const a = (w.from * Math.PI) / 180;
    // from the north (0°) it blows south, +z; from the east (90°) west, −x
    return { x: -Math.sin(a) * w.v, z: Math.cos(a) * w.v };
}

/** Where a release sends a disc: facing `yaw` (0 = north, −z), `pitch` up, `power` 0..1 of the style's arm. */
export function release(style: ThrowStyle, yaw: number, pitch: number, power: number): { vx: number; vy: number; vz: number } {
    const arm = armOf(style);
    const s = SOFTEST + (arm - SOFTEST) * Math.max(0, Math.min(1, power));
    const a = Math.max(-0.35, Math.min(0.75, pitch));
    const h = Math.cos(a) * s;
    return { vx: -Math.sin(yaw) * h, vy: Math.sin(a) * s, vz: -Math.cos(yaw) * h };
}

/** A disc leaving the hand at (x, y, z) (`ground` the ground's height there), in `wind`. */
export function launch(spec: DiscSpec, style: ThrowStyle, x: number, y: number, z: number, vx: number, vy: number, vz: number, tilt: number, wind: GolfWind | null = null, ground = y - 1.2): Disc {
    const nose = Math.atan2(vy, Math.hypot(vx, vz));
    const w = windVector(wind);
    const hand = style === 'fh' ? -1 : style === 'putt' ? 0 : 1;
    return { spec, x, y, z, vx, vy, vz, bank: Math.max(-GOLF_TILT, Math.min(GOLF_TILT, tilt)), nose, hand, wx: w.x, wz: w.z, ground, t: 0, phase: 'air', lean: 0, curl: 0, run: 0, sx: 0, sz: 0 };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The air's forces on a flying disc over `dt`: lift, drag, gravity, and its roll. */
export function fly(d: Disc, dt: number, lift = true) {
    // the air it meets: its own speed less the wind, which is weaker near the ground
    const k = WIND_LOW + (1 - WIND_LOW) * clamp01((d.y - d.ground) / WIND_HIGH);
    const ax_ = d.vx - d.wx * k, ay_ = d.vy, az_ = d.vz - d.wz * k;
    const s = Math.sqrt(ax_ * ax_ + ay_ * ay_ + az_ * az_);
    let ax = 0, ay = -G, az = 0;
    if (s > 0.01) {
        const fx = ax_ / s, fy = ay_ / s, fz = az_ / s;
        // right of the flight: forward × up, flat
        let rx = -fz, rz = fx;
        const rl = Math.hypot(rx, rz);
        if (rl > 1e-6) { rx /= rl; rz /= rl; } else { rx = 1; rz = 0; }
        // the disc's up: the world's up made square to the flight, then banked about it
        let nx = -fy * fx, ny = 1 - fy * fy, nz = -fy * fz;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const cb = Math.cos(d.bank), sb = Math.sin(d.bank);
        const ux = nx * cb - rx * sb, uy = ny * cb, uz = nz * cb - rz * sb;
        // the angle of attack: the nose against the way it goes through the air
        const alpha = Math.max(-0.6, Math.min(0.9, d.nose - Math.asin(Math.max(-1, Math.min(1, fy)))));
        const cl = cl0(d.spec) + CLA * Math.min(alpha, STALL), cd = cd0(d.spec) + CDA * alpha * alpha;
        const L = lift ? AIR * cl * s * s : 0, D = AIR * cd * s * s * (lift ? 1 : 2.5);
        ax += ux * L - fx * D; ay += uy * L - fy * D; az += uz * L - fz * D;
        if (lift && d.hand !== 0) {
            // fast it turns (rolls right for a backhand, negative turn), slowing it fades (rolls left)
            const u = s / bestSpeed(d.spec);
            const roll = TURN_K * d.spec.turn * clamp01((u - 0.85) / 0.3) + FADE_K * d.spec.fade * clamp01((0.6 - u) / 0.35);
            d.bank = Math.max(-MAX_BANK, Math.min(MAX_BANK, d.bank + d.hand * roll * dt));
        }
    }
    d.vx += ax * dt; d.vy += ay * dt; d.vz += az * dt;
}

/** How far off the pole (m) the segment from (x0, y0, z0) to (x1, y1, z1) passes through the basket's
 *  chains, or −1 when it misses them. */
export function chainsOff(b: Basket, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? clamp01(((b.x - x0) * dx + (b.z - z0) * dz) / l2) : 0;
    const px = x0 + dx * t - b.x, pz = z0 + dz * t - b.z, y = y0 + (y1 - y0) * t - b.y;
    const off = Math.sqrt(px * px + pz * pz);
    return off <= CHAINS_R && y >= CHAINS_LOW && y <= CHAINS_HIGH ? off : -1;
}

/** Whether the segment passes through the basket's chains. */
export const inChains = (b: Basket, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => chainsOff(b, x0, y0, z0, x1, y1, z1) >= 0;

/** Whether a falling segment crosses the top of the band, inside it. */
function ontoBand(b: Basket, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const top = b.y + BAND_Y;
    if (!(y0 >= top && y1 < top)) return false;
    const t = (y0 - top) / (y0 - y1), x = x0 + (x1 - x0) * t - b.x, z = z0 + (z1 - z0) * t - b.z;
    return x * x + z * z <= BAND_R * BAND_R;
}

/** A steady 0..1 for a place and a salt (the same on every client). */
export function placeHash(x: number, y: number, z: number, salt: number): number {
    let h = Math.imul(Math.floor(x / CROWN_STEP) | 0, 0x27d4eb2d) ^ Math.imul(Math.floor(y / CROWN_STEP) | 0, 0x165667b1) ^ Math.imul(Math.floor(z / CROWN_STEP) | 0, 0x9e3779b1) ^ Math.imul(salt | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Turns (vx, vz) by `a` radians to the left (seen from above: x east, z south). */
function turnLeft(d: Disc, a: number) {
    const c = Math.cos(a), s = Math.sin(a), x = d.vx, z = d.vz;
    d.vx = x * c + z * s;
    d.vz = -x * s + z * c;
}

/** Moves the disc on by `dt` (seconds; the physics' 1/60 in the game). */
export function step(d: Disc, dt: number, cast: Cast, basket: Basket | null, around: Around | null = null) {
    if (d.phase === 'rest' || d.phase === 'basket' || d.phase === 'lost' || d.phase === 'water') return;
    d.t += dt;
    if (d.t * 1000 > GOLF_LOST_MS) { d.phase = 'lost'; return; }
    if (d.phase === 'skid' || d.phase === 'roll') {
        if (d.phase === 'skid') skid(d, dt, cast); else roll(d, dt, cast);
        if (around && (d.phase as Phase) !== 'drop' && around.water(d.x, d.z)) toWater(d);
        return;
    }
    fly(d, dt, d.phase === 'air');
    const x1 = d.x + d.vx * dt, y1 = d.y + d.vy * dt, z1 = d.z + d.vz * dt;
    const sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy + d.vz * d.vz) || 1;
    if (basket) {
        // the chains: looking a little past this step, since the basket's collider (a box round the
        // chains) would stop the disc before the step that reaches them
        const k = REACH / sp;
        const off = chainsOff(basket, d.x, d.y, d.z, x1 + d.vx * k, y1 + d.vy * k, z1 + d.vz * k);
        const h = Math.hypot(d.vx, d.vz);
        if (off >= 0 && h > SPIT_SPEED && off > SPIT_OFF) {
            // through the chains' edge too hard: out the other side, slowed, turned off its line
            turnLeft(d, (off > 0 && (d.x - basket.x) * d.vz - (d.z - basket.z) * d.vx > 0 ? 1 : -1) * 0.5);
            d.vx *= 0.3; d.vz *= 0.3; d.vy = Math.min(d.vy, 0);
            d.x = x1; d.y = y1; d.z = z1;
            d.phase = 'drop';
            return;
        }
        if (off >= 0 && h > POLE_SPEED && off <= POLE_OFF) {
            // square on the pole, too hard: it clangs back
            d.vx *= -0.25; d.vz *= -0.25; d.vy = Math.min(d.vy, 0);
            d.phase = 'drop';
            return;
        }
        if (off >= 0 || (d.vy < 0 && sp < BAND_SPEED && ontoBand(basket, d.x, d.y, d.z, x1, y1, z1))) {
            d.x = basket.x; d.y = basket.y + TRAY_Y; d.z = basket.z;
            d.vx = d.vy = d.vz = 0; d.bank = 0;
            d.phase = 'basket';
            return;
        }
    }
    const mx = x1 - d.x, my = y1 - d.y, mz = z1 - d.z, len = Math.sqrt(mx * mx + my * my + mz * mz);
    // a crown's branches, every CROWN_STEP metres inside it
    const chance = around ? around.crown(d.x + mx / 2, d.y + my / 2, d.z + mz / 2) : 0;
    if (chance > 0) {
        d.run += len;
        while (d.run >= CROWN_STEP) {
            d.run -= CROWN_STEP;
            if (placeHash(d.x, d.y, d.z, 1) < chance) {
                turnLeft(d, (placeHash(d.x, d.y, d.z, 2) * 2 - 1) * CROWN_TURN);
                d.vx *= CROWN_KEEP; d.vz *= CROWN_KEEP; d.vy = Math.min(d.vy, 0) * 0.5;
                d.phase = 'drop';
                d.run = 0;
                return;
            }
        }
    } else d.run = 0;
    const hit = len > 1e-6 ? cast(d.x, d.y, d.z, mx / len, my / len, mz / len, len) : null;
    if (!hit) { d.x = x1; d.y = y1; d.z = z1; return; }
    // up to the hit, a little short of it
    const t = Math.max(0, hit.t - 0.02);
    d.x += (mx / len) * t; d.y += (my / len) * t; d.z += (mz / len) * t;
    const vn = d.vx * hit.nx + d.vy * hit.ny + d.vz * hit.nz;
    if (hit.ny >= FLAT) {
        if (around && around.water(d.x, d.z)) { toWater(d); return; }
        const tx = d.vx - vn * hit.nx, tz = d.vz - vn * hit.nz, along = Math.hypot(tx, tz), bank = Math.abs(d.bank);
        if (d.phase === 'air' && bank < SKIP_BANK && along > SKIP_SPEED && -vn < SKIP_STEEP * along) {
            // flat and fast: it skips off the ground and flies on, slower, without lift
            d.vx = tx * SKIP_KEEP; d.vz = tz * SKIP_KEEP; d.vy = Math.abs(vn) * SKIP_UP + 0.5;
            d.phase = 'drop';
            return;
        }
        if (bank > ROLL_BANK && along > ROLL_SPEED) {
            // on its edge: it rolls away, curling towards the side it leans to
            d.vx = tx * 0.8; d.vy = 0; d.vz = tz * 0.8;
            d.lean = Math.PI / 2 - bank;
            d.curl = d.bank > 0 ? 1 : -1;
            slope(d, hit.nx, hit.ny, hit.nz);
            d.phase = 'roll';
            return;
        }
        // onto the ground: it keeps some of its speed along it and skids
        d.vx = tx * 0.6; d.vy = 0; d.vz = tz * 0.6;
        d.bank = 0;
        d.phase = 'skid';
    } else {
        // a trunk, a wall: it bounces back, slow, and falls
        d.vx = (d.vx - 2 * vn * hit.nx) * 0.3; d.vy = Math.min(d.vy, 0) * 0.3; d.vz = (d.vz - 2 * vn * hit.nz) * 0.3;
        d.phase = 'drop';
    }
}

/** In the water, where it went in: gone (a penalty stroke, played from there). */
function toWater(d: Disc) {
    d.vx = d.vy = d.vz = 0;
    d.phase = 'water';
}

/** Gravity's pull along the ground under normal (nx, ny, nz). */
function slope(d: Disc, nx: number, ny: number, nz: number) {
    d.sx = G * ny * nx; d.sz = G * ny * nz;
}

/** One step along the ground at speed `s` (after slowing): stops at what stands in the way, follows
 *  the ground up and down, falls off an edge. False when it stopped or fell. */
function along(d: Disc, s: number, dt: number, cast: Cast): boolean {
    const dx = d.vx / s, dz = d.vz / s, len = s * dt;
    // what stands in its way, a hand's height up
    const wall = cast(d.x, d.y + 0.05, d.z, dx, 0, dz, len + 0.05);
    if (wall && wall.ny < FLAT) { d.vx = d.vz = 0; d.phase = 'rest'; return false; }
    const x1 = d.x + dx * len, z1 = d.z + dz * len;
    // the ground under where it goes: up a small rise, down a slope, or off an edge
    const g = cast(x1, d.y + 0.3, z1, 0, -1, 0, 0.9);
    if (!g) { d.x = x1; d.z = z1; d.vy = 0; d.phase = 'drop'; return false; }
    d.x = x1; d.z = z1; d.y = d.y + 0.3 - g.t + 0.01;
    slope(d, g.nx, g.ny, g.nz);
    return true;
}

/** On the ground: slows, runs downhill a little on a slope, stops. */
function skid(d: Disc, dt: number, cast: Cast) {
    d.vx += d.sx * dt; d.vz += d.sz * dt;
    let s = Math.hypot(d.vx, d.vz);
    const ns = Math.max(0, s - (SKID + SKID_K * s) * dt);
    if (ns < STILL) { d.vx = d.vz = 0; d.phase = 'rest'; return; }
    d.vx *= ns / s; d.vz *= ns / s; s = ns;
    along(d, s, dt, cast);
}

/** On its edge: hardly slows, runs downhill, curls towards its low side ever harder as it leans
 *  over, and falls flat to skid out. */
function roll(d: Disc, dt: number, cast: Cast) {
    d.lean += LEAN_RATE * dt;
    d.vx += d.sx * dt; d.vz += d.sz * dt;
    let s = Math.hypot(d.vx, d.vz);
    if (d.lean >= LEAN_FLAT || s < 1) {
        d.vx *= 0.5; d.vz *= 0.5; d.lean = 0; d.bank = 0;
        d.phase = 'skid';
        return;
    }
    // a leaning wheel turns towards its low side: g·tan(lean) / speed
    turnLeft(d, d.curl * Math.min(1.5, (G * Math.tan(d.lean)) / Math.max(1, s)) * dt);
    const ns = Math.max(0, s - (ROLL_DRAG + ROLL_K * s) * dt);
    d.vx *= ns / s; d.vz *= ns / s; s = ns;
    if (s < STILL) { d.vx = d.vz = 0; d.phase = 'rest'; return; }
    along(d, s, dt, cast);
}
