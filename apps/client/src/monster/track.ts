// What stands on the monster truck track (depot.ts says where it is): the jumps (a slope up and a drop behind,
// so a truck coming fast flies off it), a row of crushed cars to drive over, and the tyres round it. Plain
// data in the track's own frame (a along it, b to the left, m) and small sums, tested.
import { onTrack, TRACK } from './depot.ts';

/** A jump: its middle `a`, `b`; which way one drives up it (1 along the track, -1 back), how long, wide and high. */
export type Jump = { a: number; b: number; way: 1 | -1; len: number; wide: number; high: number };
/** (none higher than 1.5 m: what a truck feels ahead with begins above that, truck.ts) */
export const JUMPS: readonly Jump[] = [
    { a: -12, b: -7, way: 1, len: 7, wide: 6, high: 1.5 },
    { a: 16, b: -7, way: 1, len: 8, wide: 6, high: 1.5 },
    { a: 10, b: 8, way: -1, len: 7, wide: 6, high: 1.6 },
];
/** The crushed cars: a row across the left lane, `a` along, each `b`; half length, width, height (m). */
export const WRECKS: readonly { a: number; b: number; yaw: number }[] = [-4.2, -1.4, 1.4, 4.2].map((d, i) => ({ a: -14 + (i % 2) * 0.6, b: 8 + d, yaw: Math.PI / 2 + (i - 1.5) * 0.08 }));
export const WRECK = { halfLen: 2.1, halfWid: 0.85, high: 0.65 };
/** Tyres round its edge, every so many m, with gaps to drive in and out at the ends' middles. */
export const TYRE_EVERY = 2.2, GAP = 8;

/** How high a jump's slope is at `a` (track frame) over the ground under it: 0 before it, rising to `high` at its lip, 0 past it. */
export function jumpHeight(j: Jump, a: number, b: number): number {
    if (Math.abs(b - j.b) > j.wide / 2) return 0;
    const u = (a - j.a) * j.way + j.len / 2;
    return u < 0 || u > j.len ? 0 : (u / j.len) * j.high;
}

/** The places of the tyres round the edge (world x, z). */
export function tyres(): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (let a = -TRACK.half; a <= TRACK.half + 1e-6; a += TYRE_EVERY) for (const b of [-TRACK.wide, TRACK.wide]) out.push(onTrack(a, b));
    for (let b = -TRACK.wide + TYRE_EVERY; b < TRACK.wide - 1e-6; b += TYRE_EVERY) {
        if (Math.abs(b) < GAP / 2) continue;
        for (const a of [-TRACK.half, TRACK.half]) out.push(onTrack(a, b));
    }
    return out;
}
