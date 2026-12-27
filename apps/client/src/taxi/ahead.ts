// What the taxi stops for, whoever drives it: people and animals on its way or stepping into it, a
// zebra with somebody at it, a closed level crossing. How fast it may go for them. Pure, tested: this
// is what makes sure that nobody is hit. What is solid it feels for itself (car.ts).
import { DRIVE_HALF_LEN, DRIVE_HALF_WID } from '@elmhood/protocol';

/** The highest limit on the roads here (100 km/h): nothing driven goes faster. And 50 km/h, the most in a town (m/s). */
export const TOP = 100 / 3.6, TOWN = 50 / 3.6;
/** The braking it counts on (m/s²; it can do 8), how short of somebody its bumper stops (m), and how long before the brakes bite (s): another player's place is that old. */
export const PLAN = 6.5, SHORT = 2.5, LATE = 0.25;
/** Room on each side of the car (m), and how far ahead in time somebody on the move is looked for at least (s). */
const ASIDE = 0.45, SOON = 1.2;
/** Somebody this near a zebra's middle is about to cross (m, as the town's cars have it: packages/traffic CROSS_NEAR). */
export const AT_ZEBRA = 5;
/** At a zebra: so near the middle of the road one is on it (m); farther out whoever walks counts when they walk at the road, not along it (this share of their speed). */
const IN_ROAD = 3, TOWARDS = 0.4;
const FAR = 99;

/** Somebody: where, how fast, how wide (physics/crowd.ts Mover). */
export type Who = { x: number; y: number; z: number; vx: number; vz: number; r: number; h: number };
/** The car: its middle, the ground under it, which way it goes, how fast it turns (rad/s) and drives (m/s, backwards below 0). */
export type Going = { x: number; y: number; z: number; yaw: number; rate: number; v: number };
export type Place = { x: number; z: number };
/** A line across the road at a closed crossing: its middle, how far from it cars stop, the way of the road. */
export type Closed = { x: number; z: number; line: number; dir: readonly number[]; half: number };

/** The most speed with which it can stop within `d` metres. */
export const stopping = (d: number) => {
    if (d <= 0) return 0;
    // v * LATE + v² / 2 PLAN = d
    const a = PLAN * LATE;
    return Math.sqrt(a * a + 2 * PLAN * d) - a;
};
/** How far ahead of its bumper it has to look at `v` m/s (m). */
export const lookFor = (v: number) => { const s = Math.abs(v); return SHORT + s * LATE + (s * s) / (2 * PLAN) + 3; };

/** How far ahead in time somebody on the move is looked for at `v` m/s (s): faster than in a town, as long as it is on its way to where it could stop. */
const soonAt = (v: number) => (Math.abs(v) > TOWN + 0.1 ? Math.max(SOON, lookFor(v) / Math.abs(v) + 0.3) : SOON);

/** How far along its way (m, from its middle) somebody at (px, pz) is met; FAR when it passes them. */
function met(c: Going, px: number, pz: number, r: number, reach: number): number {
    const way = c.v < 0 ? -1 : 1, v = Math.max(2, Math.abs(c.v)), bend = c.rate / v, wide = DRIVE_HALF_WID + ASIDE + r;
    let x = c.x, z = c.z, yaw = c.yaw;
    for (let s = 0; s <= reach; s += 0.5) {
        const fx = -Math.sin(yaw) * way, fz = -Math.cos(yaw) * way, dx = px - x, dz = pz - z;
        const along = dx * fx + dz * fz;
        // (beside its middle or behind: it drives on past them)
        if (along >= -0.25 && along <= 0.5 && Math.abs(dx * fz - dz * fx) < wide) return s;
        x += fx * 0.5; z += fz * 0.5; yaw += bend * 0.5;
    }
    return FAR;
}

/** The most speed (m/s) the way it goes that people allow: whoever is on it, or will be in a moment. */
export function forPeople(c: Going, who: readonly Who[], n: number): number {
    const look = lookFor(c.v), reach = DRIVE_HALF_LEN + look, soon = soonAt(c.v);
    let most = FAR;
    for (let i = 0; i < n; i++) {
        const w = who[i]!;
        if (Math.abs(w.x - c.x) > reach + 4 || Math.abs(w.z - c.z) > reach + 4 || w.y > c.y + 2.2 || w.y + w.h < c.y - 1.5) continue;
        for (let t = 0; t <= soon; t += 0.3) {
            const s = met(c, w.x + w.vx * t, w.z + w.vz * t, w.r, reach);
            if (s < FAR) most = Math.min(most, stopping(s - DRIVE_HALF_LEN - w.r - SHORT));
            if (w.vx === 0 && w.vz === 0) break;
        }
    }
    return most;
}

/** The most speed a zebra on its way allows: it stops short of one with somebody at it, unless it is on it already.
 *  `waited`: it has stood there a while, so whoever just stands there isn't about to cross. */
export function forZebras(c: Going, zebras: readonly Place[], who: readonly Who[], n: number, waited = false): number {
    let most = FAR;
    for (const q of zebras) {
        const s = met(c, q.x, q.z, 1, DRIVE_HALF_LEN + lookFor(c.v) + SHORT);
        if (s >= FAR || s < DRIVE_HALF_LEN + 1) continue;
        for (let i = 0; i < n; i++) {
            const w = who[i]!;
            const v = Math.hypot(w.vx, w.vz), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), side = (w.x - q.x) * rx + (w.z - q.z) * rz, over = w.vx * rx + w.vz * rz;
            if (v < 0.2 ? waited : Math.abs(side) > IN_ROAD && (side > 0 ? -over : over) < TOWARDS * v) continue;
            if (Math.min(Math.hypot(w.x - q.x, w.z - q.z), Math.hypot(w.x + w.vx * 0.5 - q.x, w.z + w.vz * 0.5 - q.z)) < AT_ZEBRA) { most = Math.min(most, stopping(s - DRIVE_HALF_LEN - SHORT)); break; }
        }
    }
    return most;
}

/** The most speed a closed level crossing allows: up to its line, and off it once on it. */
export function forCrossing(c: Going, at: Closed): number {
    const dx = at.x - c.x, dz = at.z - c.z, way = c.v < 0 ? -1 : 1, fx = -Math.sin(c.yaw) * way, fz = -Math.cos(c.yaw) * way;
    const [ux, uz] = at.dir as [number, number], along = dx * ux + dz * uz, aside = Math.abs(dx * uz - dz * ux);
    if (aside > at.half + 2 || (dx * fx + dz * fz) <= 0) return FAR;
    const left = Math.abs(along) - at.line - DRIVE_HALF_LEN - 0.5;
    // its bumper past the line: it goes on over
    return left < -1 ? FAR : stopping(left);
}
