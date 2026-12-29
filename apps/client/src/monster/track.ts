// What stands on the monster truck track (depot.ts says where it is): the jumps (a slope up and a drop behind,
// so a truck coming fast flies off it), a row of crushed cars to drive over, and the tyres round it. Plain
// data in the track's own frame (a along it, b to the left, m) and small sums, tested.
import { inFrame, onTrack, TRACK } from './depot.ts';

/** A jump: its middle `a`, `b`; which way one drives up it (1 along the track, -1 back), how long, wide and high. */
export type Jump = { a: number; b: number; way: 1 | -1; len: number; wide: number; high: number };
/** (none higher than `JUMP_TOP`: what a truck feels ahead with begins above that, truck.ts) */
export const JUMP_TOP = 1.5;
export const JUMPS: readonly Jump[] = [
    { a: -12, b: -7, way: 1, len: 7, wide: 6, high: 1.5 },
    { a: 16, b: -7, way: 1, len: 8, wide: 6, high: 1.5 },
    { a: 10, b: 8, way: -1, len: 7, wide: 6, high: 1.5 },
];
/** The crushed cars: a row in the left lane, side by side, each lying across the way one drives over them: `a`
 *  along, `b`, its turn from across (rad), which of the traffic's car shapes and how it is painted. */
export const WRECKS: readonly { a: number; b: number; yaw: number; seed: number }[] = [0, 1, 2, 3, 4].map((i) => ({ a: -18 + i * 2.05, b: 8 + ((i * 7) % 3 - 1) * 0.3, yaw: Math.PI / 2 + ((i * 5) % 4 - 1.5) * 0.06, seed: 11 + i * 17 }));
/** How long and wide one is at most (m, as the traffic's longest car), and how high, crushed. */
export const WRECK = { halfLen: 2.65, halfWid: 1, high: 0.62 };
/** Tyres round its edge, every so many m, with gaps to drive in and out at the ends' middles. */
export const TYRE_EVERY = 2.2, GAP = 8;

/** How high a jump's slope is at `a` (track frame) over the ground under it: 0 before it, rising to `high` at its lip, 0 past it. */
export function jumpHeight(j: Jump, a: number, b: number): number {
    if (Math.abs(b - j.b) > j.wide / 2) return 0;
    const u = (a - j.a) * j.way + j.len / 2;
    return u < 0 || u > j.len ? 0 : (u / j.len) * j.high;
}

/** How far out a jump's earth slopes off at each side, where it is `high` m high. */
export const slopeOut = (high: number) => 0.5 + high * 1.5;
/** How high a jump is at (a, b), its sloping sides too. */
export function moundHeight(j: Jump, a: number, b: number): number {
    const high = jumpHeight(j, a, j.b), out = Math.abs(b - j.b) - j.wide / 2;
    return high * Math.max(0, Math.min(1, 1 - out / slopeOut(high)));
}
/** What is solid of a jump: the corners, a, b and height over the ground, of its slope and of the foot of its sides (0.3 m down). */
export function moundCorners(j: Jump): [number, number, number][] {
    const foot = j.a - j.way * j.len / 2, lip = j.a + j.way * j.len / 2;
    return [-1, 1].flatMap((s) => { const at = (more: number) => j.b + s * (j.wide / 2 + more); return [[foot, at(0), 0], [foot, at(slopeOut(0)), -0.3], [lip, at(0), j.high], [lip, at(slopeOut(j.high)), 0], [lip, at(slopeOut(j.high)), -0.3]] as [number, number, number][]; });
}

/** How high what one drives on at (a, b) stands over the ground: a jump, a crushed car, or 0. */
export function heightOn(a: number, b: number): number {
    for (const j of JUMPS) { const h = moundHeight(j, a, b); if (h > 0) return h; }
    for (const w of WRECKS) if (Math.abs(a - w.a) < WRECK.halfWid && Math.abs(b - w.b) < WRECK.halfLen) return WRECK.high;
    return 0;
}

/** The floor of packed earth lies in squares this big (m), and this high over the ground. */
export const FLOOR_CELL = 1, FLOOR_UP = 0.035;
/** How finely `floorAt` looks over the ground (m). */
const LOOK = 0.25;
/** How high the floor's corner at (a, b) (track frame) lies: over the highest ground in the four squares it is a corner
 *  of. Then each square lies over the highest ground under it (none of its corners is lower), and the ground, whose
 *  folds run across the squares (it is made of 5 m triangles), never shows through. Where it falls away the floor
 *  lies a little over it, as a layer of earth would. */
export function floorAt(ground: (x: number, z: number) => number, a: number, b: number): number {
    let top = -Infinity;
    for (let da = -FLOOR_CELL; da <= FLOOR_CELL + 1e-9; da += LOOK) for (let db = -FLOOR_CELL; db <= FLOOR_CELL + 1e-9; db += LOOK) {
        const p = onTrack(a + da, b + db);
        top = Math.max(top, ground(p.x, p.z));
    }
    return top + FLOOR_UP;
}

/** Whether the ring of tyres stops a truck whose nose is at (x, z), going the way (dx, dz) (a unit long), its middle `half` m behind: anywhere along
 *  the ring but in the ways out at its ends, from within and from without. What of it is over the line already doesn't hold it from backing away. */
export function ringStops(x: number, z: number, dx: number, dz: number, half: number): boolean {
    const p = inFrame(x - dx * half, z - dz * half), q = inFrame(x + dx * RING, z + dz * RING), da = q.a - p.a, db = q.b - p.b;
    const met = (from: number, by: number, line: number, other: number, by2: number, reach: number, open: number) => {
        if (from === line || (from < line) === (from + by < line)) return false;
        const at = Math.abs(other + (by2 * (line - from)) / by);
        return at <= reach + 0.5 && at >= open;
    };
    for (const s of [-1, 1]) if (met(p.b, db, s * TRACK.wide, p.a, da, TRACK.half, 0) || met(p.a, da, s * TRACK.half, p.b, db, TRACK.wide, GAP / 2 - 0.5)) return true;
    return false;
}
/** A tyre's half width, and a little (m). */
const RING = 0.7;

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
