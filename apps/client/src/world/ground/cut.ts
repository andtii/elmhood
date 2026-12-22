// Cutting flat pieces: along a line, and at the triangles the ground is drawn with, so that what is laid on it lies on
// what is seen. Pure, numbers only: the light ground's worker uses it too.

/** x, y, z and whatever else goes with a corner (its normal, how far along a road it is): that is cut in proportion. */
export type Pt = number[];
export type Poly = Pt[];
/** The ground's samples, as a tile's data has them; its squares are split as gridHeight.ts says. */
export type Samples = { step: number; n: number; origin: readonly [number, number]; heights: ArrayLike<number> };

/** The part of convex p on one side of the line a-b: left of it (`keep` 1) or right of it (-1). */
export function side(p: Poly, a: readonly [number, number], b: readonly [number, number], keep: 1 | -1): Poly {
    const dx = b[0] - a[0], dz = b[1] - a[1], out: Poly = [];
    const d = (q: Pt) => (dx * (q[2]! - a[1]) - dz * (q[0]! - a[0])) * keep;
    for (let i = 0; i < p.length; i++) {
        const q = p[i]!, r = p[(i + 1) % p.length]!, dq = d(q), dr = d(r);
        if (dq >= 0) out.push(q);
        if ((dq > 0 && dr < 0) || (dq < 0 && dr > 0)) { const t = dq / (dq - dr); out.push(q.map((v, k) => v + (r[k]! - v) * t)); }
    }
    return out;
}

/** Convex p cut at the ground's triangles: each piece with the ground's height for y, and how that rises towards x and
 *  towards z there. What of p is outside the ground is left out. */
export function onTriangles(g: Samples, p: Poly, put: (piece: Poly, gx: number, gz: number) => void): void {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const v of p) { minX = Math.min(minX, v[0]!); maxX = Math.max(maxX, v[0]!); minZ = Math.min(minZ, v[2]!); maxZ = Math.max(maxZ, v[2]!); }
    const { step, n } = g, [x0, z0] = g.origin, H = (i: number, j: number) => g.heights[j * n + i]!;
    const i0 = Math.max(0, Math.floor((minX - x0) / step)), i1 = Math.min(n - 2, Math.floor((maxX - x0) / step));
    const j0 = Math.max(0, Math.floor((minZ - z0) / step)), j1 = Math.min(n - 2, Math.floor((maxZ - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const ax = x0 + i * step, az = z0 + j * step, bx = ax + step, bz = az + step;
        const a = H(i, j), b = H(i + 1, j), c = H(i, j + 1), d = H(i + 1, j + 1);
        // the square's two triangles, on either side of its diagonal from (i, j) to (i + 1, j + 1): the upper right, the lower left
        for (const [round, gx, gz] of [[[[ax, az], [bx, az], [bx, bz]], (b - a) / step, (d - b) / step], [[[ax, az], [bx, bz], [ax, bz]], (d - c) / step, (c - a) / step]] as [[number, number][], number, number][]) {
            let q = p;
            for (let k = 0; k < 3 && q.length > 2; k++) q = side(q, round[k]!, round[(k + 1) % 3]!, 1);
            if (q.length > 2) put(q.map((v) => [v[0]!, a + gx * (v[0]! - ax) + gz * (v[2]! - az), ...v.slice(2)]), gx, gz);
        }
    }
}
