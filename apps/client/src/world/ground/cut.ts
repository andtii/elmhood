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

const area = (p: Poly) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]!; s += (p[i]![0]! - p[0]![0]!) * (q[2]! - p[0]![2]!) - (q[0]! - p[0]![0]!) * (p[i]![2]! - p[0]![2]!); } return Math.abs(s) / 2; };

/** Remove clockwise convex quads (as seen in x,z), keeping interpolated
 * attributes along the cut. Used by cellar drives and the banks of brooks. */
export function cutQuads(g: Samples, at: readonly { of: Float32Array; each: number }[], idx: ArrayLike<number>, rings: readonly (readonly (readonly [number, number])[])[],
    fill?: (piece: Poly, ring: number) => Poly[]): { of: Float32Array[]; idx: number[]; added: number[]; fillStart: number } {
    if (!rings.length) return { of: at.map((q) => q.of), idx: Array.from(idx), added: [], fillStart: idx.length };
    const hit = new Map<number, Poly[]>(), more: number[][] = at.map(() => []), last = g.n - 2, clamp = (v: number) => Math.min(last, Math.max(0, Math.floor(v)));
    const corner = (v: number) => at.flatMap((q) => Array.from(q.of.subarray(v * q.each, (v + 1) * q.each)));
    const inside: Poly[] = [];
    // Resolve overlap once. A later branch can only cut what the first left.
    const minArea = fill ? 1e-10 : 1e-5;
    for (const [which, ring] of rings.entries()) {
        const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
        for (let j = clamp((Math.min(...zs) - g.origin[1]) / g.step); j <= clamp((Math.max(...zs) - g.origin[1]) / g.step); j++) for (let i = clamp((Math.min(...xs) - g.origin[0]) / g.step); i <= clamp((Math.max(...xs) - g.origin[0]) / g.step); i++) for (const k of [0, 3]) {
            const n = (j * (g.n - 1) + i) * 6 + k, whole = hit.get(n) ?? [[0, 1, 2].map((c) => corner(idx[n + c]!))];
            let touched = false;
            const left = whole.flatMap((p) => {
                const out: Poly[] = [];
                let rest = p;
                for (let e = 0; e < 4 && rest.length > 2; e++) { const [a, b] = [ring[(e + 1) % 4]!, ring[e]!]; out.push(side(rest, a, b, -1)); rest = side(rest, a, b, 1); }
                if (rest.length < 3 || area(rest) < minArea) return [p];
                if (fill) for (const f of fill(rest, which)) if (f.length > 2 && area(f) > minArea) inside.push(f);
                touched = true;
                return out.filter((q) => q.length > 2 && area(q) > minArea);
            });
            if (touched) hit.set(n, left);
        }
    }
    const out: number[] = [];
    let next = at[0]!.of.length / at[0]!.each;
    const append = (p: Poly) => {
        for (const v of p) { let from = 0; at.forEach((q, k) => { more[k]!.push(...v.slice(from, from += q.each)); }); }
        for (let k = 1; k + 1 < p.length; k++) out.push(next, next + k, next + k + 1);
        next += p.length;
    };
    for (let n = 0; n < idx.length; n += 3) {
        const cut = hit.get(n);
        if (!cut) out.push(idx[n]!, idx[n + 1]!, idx[n + 2]!);
        else for (const p of cut) append(p);
    }
    const fillStart = out.length;
    for (const p of inside) append(p);
    return { of: at.map((q, k) => { const all = new Float32Array(q.of.length + more[k]!.length); all.set(q.of); all.set(more[k]!, q.of.length); return all; }), idx: out, added: more[0]!, fillStart };
}
