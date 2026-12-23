// The cable trough along the main line: a concrete channel level with the ground, its lids a metre long, which the signals' and the crossings' cables
// lie in. Along the line's one side, past the masts' feet, and left out where something else is: a road or path, a platform, a bridge, another track.
// Which side it lies on is a guess, by rule (the east, or the south where the line runs that way). Pure but for the builder it draws into.
import { tint, type SurfaceBuilder } from '../ground/builder.ts';
import { deckOver } from './decks.ts';
import { overBridge } from './bridges.ts';
import { nearestTrack, type RailData, type RailEdge } from './railData.ts';
import type { Section } from './rails.ts';

/** From the track's middle to the trough's (m): past the masts' feet and the signals'. Its half width, and how far its lids stand over the ground. */
export const TROUGH = 3.85;
const HALF = 0.19, OVER = 0.05, DEEP = 0.45;
/** Its height goes by the ground at these places along it (m). */
const STEADY = [-6, -4, -2, 0, 2, 4, 6];
/** No other track is nearer its middle than this (m), on whichever side. */
const ROOM = 2.6;
const LID = tint('#a09d96'), SIDE = tint('#7d7a74');

/** Which side of `e`'s way at S it lies on: 1 or -1 (times the normal (-tz, tx)). */
export const troughSide = (S: Section): 1 | -1 => { const nx = -S.tz, nz = S.tx; return nx + 0.3 * nz > 0 ? 1 : -1; };

/** Is there a trough beside `e` at S? `taken`: a road, a platform or such is at (x, z). */
export function hasTrough(e: RailEdge, S: Section, data: RailData, taken: (x: number, z: number) => boolean): boolean {
    if (!e.electrified || e.kind !== 'main') return false;
    const s = troughSide(S), at = (o: number): [number, number] => [S.x - S.tz * s * o, S.z + S.tx * s * o], [x, z] = at(TROUGH);
    if (overBridge(x, z, S.y) || deckOver(x, z, 1.5) !== null) return false;
    // (the line's own side only: nothing of the railway beyond it)
    const n = nearestTrack(x, z, TROUGH - 0.1, undefined, data), far = nearestTrack(...at(TROUGH + 4), 4 + TROUGH - 0.3, undefined, data);
    if ((n && n.d < Math.max(ROOM, TROUGH - 0.4)) || far) return false;
    return ![-0.6, 0, 0.6].some((o) => taken(...at(TROUGH + o)));
}

/** Draws it from A to B, on the ground `land(S, o, along)`, o m to the side and so far on; `ends`: which of its ends are open to see. */
export function layTrough(b: SurfaceBuilder, A: Section, B: Section, land: (S: Section, o: number, along: number) => number, type: number, ends: [boolean, boolean]) {
    const row = (S: Section) => {
        const s = troughSide(S), nx = -S.tz * s, nz = S.tx * s, on = (o: number, d: number) => land(S, s * o, d), mid = STEADY.reduce((q, d) => q + on(TROUGH, d), 0) / STEADY.length;
        // (as steady as a real one, over the ground's coarse folds, and never under them)
        const y = Math.max(mid + OVER, ...[TROUGH - HALF, TROUGH + HALF].flatMap((o) => [-1.5, 0, 1.5].map((d) => on(o, d) + 0.02)));
        return { S, nx, nz, y, p: [TROUGH - HALF, TROUGH + HALF].map((q) => [S.x + nx * q, S.z + nz * q] as const) };
    };
    const a = row(A), c = row(B);
    const v = (r: typeof a, k: 0 | 1, y: number, n: readonly [number, number, number], col: typeof LID, u: number) => b.v(r.p[k]![0], y, r.p[k]![1], n[0], n[1], n[2], col, u, k ? HALF * 2 : 0, type, 0.9);
    const UP = [0, 1, 0] as const, t = [v(a, 0, a.y, UP, LID, A.s), v(a, 1, a.y, UP, LID, A.s), v(c, 1, c.y, UP, LID, B.s), v(c, 0, c.y, UP, LID, B.s)] as const;
    b.triUp(t[0], t[1], t[2]); b.triUp(t[0], t[2], t[3]);
    for (const k of [0, 1] as const) {
        const g = k ? 1 : -1, n = [a.nx * g, 0, a.nz * g] as const;
        b.quadFacing(v(a, k, a.y, n, SIDE, A.s), v(c, k, c.y, n, SIDE, B.s), v(c, k, c.y - DEEP, n, SIDE, B.s), v(a, k, a.y - DEEP, n, SIDE, A.s), n[0], n[2]);
    }
    for (const [i, r] of [a, c].entries()) if (ends[i]) {
        const g = i ? 1 : -1, n = [r.S.tx * g, 0, r.S.tz * g] as const;
        b.quadFacing(v(r, 0, r.y, n, SIDE, 0.5), v(r, 1, r.y, n, SIDE, 0.5), v(r, 1, r.y - DEEP, n, SIDE, 0.5), v(r, 0, r.y - DEEP, n, SIDE, 0.5), n[0], n[2]);
    }
}
