// Birds on the ground: where in a tile a flock comes down (open lawns and squares, clear of streets, paths,
// walls and what stands there), and what each bird does there: hops or walks a few steps, pecks, looks up.
// As everything about the birds it follows from the tile and the shared clock. Pure.
import { daylightSpan, outsideDist, toSwedish } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { siteOf } from '../world/site.ts';
import { sampleGrid } from '../world/terrain.ts';
import { greenSpots } from './boars.ts';
import { placedRings } from './placed.ts';
import type { BirdPose, Flock, Perch } from './birds.ts';

/** How wide a flock spreads on the ground (m, its radius). */
export const PATCH = 2.2;
/** How many places on the ground a flock has, and how far they lie from its first tree (m). */
const MOST = 4, NEAR = 75;
/** The ground birds come down on, and the smallest such piece (m²). */
const OPEN: ReadonlySet<string> = new Set(['grass', 'paved', 'sand']), SMALLEST = 25;
/** So far off a street's or a path's edge, a wall, a hedge, and a thing or a trunk (m), over the flock's own width. */
const OFF = { road: 0.6, house: 1.2, barrier: 0.5, thing: 0.2 };
const EIGHT: readonly XZ[] = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

/** The places on the ground of a tile where a flock may come down, in steps of a few ms at most. */
export function* openGround(t: GenTile): Generator<void, XZ[]> {
    const spots = greenSpots(t, OPEN, SMALLEST, false, 3);
    if (!spots.length) return [];
    const site = siteOf(t), g = t.terrain[0];
    yield;
    const open: XZ[] = [], fits = ([x, z]: XZ) => {
        const near = site.near(x, z, 8);
        if (near.onRoad(x, z, PATCH + OFF.road) || near.atPoint(x, z, PATCH + OFF.thing) || near.atBarrier(x, z, PATCH + OFF.barrier) || near.onTrack(x, z, 8) || near.inHouse(x, z)
            || placedRings().some((r) => outsideDist(r as XZ[], x, z) < PATCH + OFF.thing)) return false;
        const y = sampleGrid(g, x, z), { minX, maxX, minZ, maxZ } = t.bounds;
        return EIGHT.every(([c, s]) => {
            const px = x + c * PATCH, pz = z + s * PATCH;
            return px > minX && px < maxX && pz > minZ && pz < maxZ && !near.inHouse(x + c * PATCH / 2, z + s * PATCH / 2) && !near.inHouse(x + c * (PATCH + OFF.house), z + s * (PATCH + OFF.house))
                && !near.onArea(px, pz, /^(water|parking|platform|pitch|forest)$/) && Math.abs(sampleGrid(g, px, pz) - y) < 0.5;
        });
    };
    for (const [i, p] of spots.entries()) { if (fits(p)) open.push(p); if (i % 25 === 24) yield; }
    return open;
}

/** Of those, a flock's own, near its first tree. */
export function groundOf(r: () => number, home: Perch, open: readonly XZ[], grid: GenTile['terrain'][0]): Perch[] {
    const near = open.filter(([x, z]) => Math.hypot(x - home.x, z - home.z) < NEAR), out: Perch[] = [];
    for (let i = 0; i < MOST * 5 && out.length < MOST && near.length; i++) {
        const [x, z] = near[Math.floor(r() * near.length)]!;
        if (out.every((q) => Math.hypot(q.x - x, q.z - z) > 8)) out.push({ x, y: sampleGrid(grid, x, z), z, r: PATCH, h: 0, ground: true });
    }
    return out;
}

/** Whether birds are down feeding at a moment (s on the shared clock): from half an hour after sunrise to half an hour before sunset. */
export function feeding(s: number): boolean {
    const { up, down, now } = daylightSpan(toSwedish(s * 1000));
    return now > up + 30 && now < down - 30;
}

/** How each kind gets about: it moves on every `every` s, at `speed` m/s, in hops so long and so high, or (0) on foot. */
const FEET = { jackdaw: { every: 4.2, speed: 0.55, hop: 0, high: 0 }, sparrow: { every: 2.3, speed: 1.1, hop: 0.17, high: 0.05 } } as const;
/** How far from its own place in the flock a bird goes (m). */
const REACH = 0.42;

/** A steady 0..1 for bird `b` at its step `n`. */
export function chance(f: Flock, b: number, n: number, k: number): number {
    let h = Math.imul(f.seed ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(n | 0, 0x85ebca6b), 0xc2b2ae35) ^ Math.imul(k + 1, 0x27d4eb2f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
const at = { x: 0, z: 0 }, to = { x: 0, z: 0 };
/** Where bird `m` stands after its step `n`: round a place of its own, so that no two stand in each other. */
function place(f: Flock, m: number, p: Perch, n: number, o: { x: number; z: number }) {
    const a = m * 2.39996 + f.seed, d = Math.sqrt((m + 0.5) / f.birds.length) * (p.r - REACH), c = chance(f, m, n, 0) * Math.PI * 2, e = Math.sqrt(chance(f, m, n, 1)) * REACH;
    o.x = p.x + Math.cos(a) * d + Math.cos(c) * e; o.z = p.z + Math.sin(a) * d + Math.sin(c) * e;
}

/** Bird `m` of flock `f` on the ground at `p`, at time `t` (s). */
export function forage(f: Flock, m: number, p: Perch, t: number, out: BirdPose) {
    const b = f.birds[m]!, F = FEET[f.kind], s = (t + b.phase) / F.every, n = Math.floor(s), u = (s - n) * F.every;
    place(f, m, p, n - 1, at); place(f, m, p, n, to);
    const dx = to.x - at.x, dz = to.z - at.z, d = Math.hypot(dx, dz), took = d / F.speed;
    // in whole hops; on foot evenly
    let w = took > 0 ? Math.min(1, u / took) : 1;
    out.hop = 0; out.stride = 0;
    if (F.hop > 0) {
        const hops = Math.max(1, Math.round(d / F.hop)), i = Math.floor(w * hops), v = w * hops - i;
        // (a moment on the ground between two hops)
        const air = Math.max(0, (v - 0.35) / 0.65);
        w = Math.min(1, (i + air * air * (3 - 2 * air)) / hops);
        out.hop = 4 * air * (1 - air) * F.high;
    } else if (w < 1) out.stride = (u * F.speed) / 0.16;
    out.x = at.x + dx * w; out.z = at.z + dz * w; out.y = p.y;
    out.yaw = Math.atan2(-dx, -dz);
    out.pitch = 0; out.look = 0; out.peck = 0;
    out.ground = true; out.high = out.flying = false;
    const still = u - took;
    if (still <= 0) return;
    const does = chance(f, m, n, 2);
    if (does < 0.7) { // pecks a few times, each quick down and up again
        const pecks = 1 + Math.floor(chance(f, m, n, 3) * 4), v = (still - 0.15) / 0.42, i = Math.floor(v);
        if (v > 0 && i < pecks) { const q = v - i; out.peck = q < 0.7 ? Math.sin((q / 0.7) * Math.PI) ** 0.7 : 0; }
    } else { // or stands up and looks about, its head turned in jerks
        const i = Math.floor(still / 0.6);
        out.look = (chance(f, m, n * 8 + i, 4) - 0.5) * 2.4;
        out.pitch = 0.18;
    }
}
