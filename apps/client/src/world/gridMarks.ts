// Marking on a grid of points what lies where, once, instead of asking of each point everything a tile has: near a line, inside a ring. Pure.
import { segDist } from '../../../../packages/protocol/src/segment.ts';

type XZ = readonly [number, number];
/** `n` points a side, `step` m apart, the first at (x0, z0), row by row southward. */
export type Grid = { n: number; step: number; x0: number; z0: number };
/** Marks the grid's vertices within `r` of the line `pts` (one point: a circle). */
export function markLine(g: Grid, mask: Uint8Array, pts: readonly XZ[], r: number) {
    const span = (lo: number, hi: number, o: number) => [Math.max(0, Math.ceil((lo - r - o) / g.step)), Math.min(g.n - 1, Math.floor((hi + r - o) / g.step))] as const;
    const segs = pts.length === 1 ? [[pts[0]!, pts[0]!]] : pts.slice(1).map((b, k) => [pts[k]!, b]);
    for (const [a, b] of segs) {
        const [i0, i1] = span(Math.min(a![0], b![0]), Math.max(a![0], b![0]), g.x0), [j0, j1] = span(Math.min(a![1], b![1]), Math.max(a![1], b![1]), g.z0);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const k = j * g.n + i;
            if (mask[k]) continue;
            const x = g.x0 + i * g.step, z = g.z0 + j * g.step;
            if (segDist(x, z, a!, b!) < r) mask[k] = 1;
        }
    }
}
/** Marks the grid's vertices inside `ring`, row by row, by the same sums as `inside`. */
export function fillRing(g: Grid, mask: Uint8Array, ring: readonly XZ[]) {
    let lo = Infinity, hi = -Infinity;
    for (const p of ring) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    const j0 = Math.max(0, Math.ceil((lo - g.z0) / g.step)), j1 = Math.min(g.n - 1, Math.floor((hi - g.z0) / g.step));
    if (j0 > j1) return;   // (between two rows: most of a street's small triangles)
    const xs: number[] = [];
    for (let j = j0; j <= j1; j++) {
        const z = g.z0 + j * g.step;
        xs.length = 0;
        for (let p = 0, q = ring.length - 1; p < ring.length; q = p++) {
            const a = ring[p]!, b = ring[q]!;
            if ((a[1] > z) !== (b[1] > z)) xs.push(((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]);
        }
        if (!xs.length) continue;
        if (xs.length > 2) xs.sort((u, v) => u - v);
        else if (xs[0]! > xs[1]!) xs.reverse();
        // a vertex is inside when an odd number of crossings lie beyond it (x < crossing)
        let c = 0;
        for (let i = Math.max(0, Math.floor((xs[0]! - g.x0) / g.step)), end = Math.min(g.n - 1, Math.ceil((xs[xs.length - 1]! - g.x0) / g.step)); i <= end; i++) {
            const x = g.x0 + i * g.step;
            while (c < xs.length && !(x < xs[c]!)) c++;
            if ((xs.length - c) % 2 === 1) mask[j * g.n + i] = 1;
        }
    }
}
