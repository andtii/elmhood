// Cutting flat pieces: along a line, and at the triangles the ground is drawn with, so that what is laid on it lies on
// what is seen. Pure, numbers only: the light ground's worker uses it too.

/** x, y, z and whatever else goes with a corner (its normal, how far along a road it is): that is cut in proportion. */
export type Pt = number[];
export type Poly = Pt[];
/** The ground's samples, as a tile's data has them; its squares are split as gridHeight.ts says. */
export type Samples = { step: number; n: number; origin: readonly [number, number]; heights: ArrayLike<number> };

/** The part of convex p on one side of the line a-b: left of it (`keep` 1) or right of it (-1). p itself where all of it is:
 *  what comes back is to read, not to change. */
export function side(p: Poly, a: readonly [number, number], b: readonly [number, number], keep: 1 | -1): Poly {
    const dx = b[0] - a[0], dz = b[1] - a[1], n = p.length;
    // (most pieces lie on one side: those are neither cut nor copied. A tile cuts some hundred thousand)
    let on = 0;
    for (let i = 0; i < n; i++) if ((dx * (p[i]![2]! - a[1]) - dz * (p[i]![0]! - a[0])) * keep >= 0) on++;
    if (on === n) return p;
    if (!on) return NOTHING;
    const out: Poly = [];
    let q = p[0]!, dq = (dx * (q[2]! - a[1]) - dz * (q[0]! - a[0])) * keep;
    for (let i = 0; i < n; i++) {
        const r = p[i + 1 < n ? i + 1 : 0]!, dr = (dx * (r[2]! - a[1]) - dz * (r[0]! - a[0])) * keep;
        if (dq >= 0) out.push(q);
        if ((dq > 0 && dr < 0) || (dq < 0 && dr > 0)) {
            const t = dq / (dq - dr), cut: Pt = [];
            for (let k = 0; k < q.length; k++) cut.push(q[k]! + (r[k]! - q[k]!) * t);
            out.push(cut);
        }
        q = r; dq = dr;
    }
    return out;
}
const NOTHING: Poly = [];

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
        const from: [number, number] = [ax, az], to: [number, number] = [bx, bz];
        for (let lower = 0; lower < 2; lower++) {
            const gx = lower ? (d - c) / step : (b - a) / step, gz = lower ? (c - a) / step : (d - b) / step;
            const u: [number, number] = lower ? to : [bx, az], w: [number, number] = lower ? [ax, bz] : to;
            let q = side(p, from, u, 1);
            if (q.length > 2) q = side(q, u, w, 1);
            if (q.length > 2) q = side(q, w, from, 1);
            if (q.length > 2) put(q.map((v) => [v[0]!, a + gx * (v[0]! - ax) + gz * (v[2]! - az), ...v.slice(2)]), gx, gz);
        }
    }
}
