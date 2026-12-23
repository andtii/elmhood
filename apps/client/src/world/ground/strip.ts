// A line laid on the ground as a strip: the roads between the towns (light/roads.ts) and the paths laid by hand
// (laidPath.ts). Pure: it runs in the light worker.

export type XZ = [number, number];
/** A corner of a strip: metres along it (`s`) and across it from the middle (`t`). */
export type V = { x: number; z: number; s: number; t: number };

/** The strip of a line `w` m wide (or so wide at each of its points) as quads (convex, in order along it; each segment's left half then its right), mitred
 *  at the bends; `s0` m along the road. `before` and `after`: a point of the road it goes on as at an end (roadEnds.ts),
 *  mitred towards it. */
export function strip(pts: readonly Readonly<XZ>[], w: number | readonly number[], s0 = 0, before?: XZ, after?: XZ): V[][] {
    const n = pts.length, L: V[] = [], R: V[] = [];
    let s = s0;
    for (let i = 0; i < n; i++) {
        if (i > 0) s += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        const norm = (a: Readonly<XZ>, b: Readonly<XZ>): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
        const n1 = i > 0 ? norm(pts[i - 1]!, pts[i]!) : before ? norm(before, pts[i]!) : norm(pts[i]!, pts[i + 1]!);
        const n2 = i < n - 1 ? norm(pts[i]!, pts[i + 1]!) : after ? norm(pts[i]!, after) : n1;
        let mx = n1[0] + n2[0], mz = n1[1] + n2[1];
        const ml = Math.hypot(mx, mz);
        if (ml < 1e-6) { mx = n1[0]; mz = n1[1]; } else { mx /= ml; mz /= ml; }
        // the mitre's length, kept to twice the half width at sharp bends
        const k = Math.min(2, 1 / Math.max(0.5, mx * n1[0] + mz * n1[1]));
        const [x, z] = pts[i]!, h = (typeof w === 'number' ? w : w[i]!) / 2;
        L.push({ x: x + mx * h * k, z: z + mz * h * k, s, t: h });
        R.push({ x: x - mx * h * k, z: z - mz * h * k, s, t: -h });
    }
    // each segment in two halves, edge to middle line: the distance from the edge (the material's kerb, its grime
    // and its snow) rises to the middle instead of being the edges' 0 straight across
    const C = L.map((l, i) => ({ x: (l.x + R[i]!.x) / 2, z: (l.z + R[i]!.z) / 2, s: l.s, t: 0 }));
    const quads: V[][] = [];
    for (let i = 0; i + 1 < n; i++) quads.push([L[i]!, L[i + 1]!, C[i + 1]!, C[i]!], [C[i]!, C[i + 1]!, R[i + 1]!, R[i]!]);
    return quads;
}
