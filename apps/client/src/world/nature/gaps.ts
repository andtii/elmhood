// Openings cut into generated fences, rails and hedges (a tile's hall asks for one in front of its
// door, see hall/types.ts): the parts of a line inside a circle are left out.
export type XZ = [number, number];
export type Gap = { x: number; z: number; r: number };

/** Splits a polyline into the pieces outside every gap (each piece at least two points). */
export function cutLine(pts: XZ[], gaps: Gap[]): XZ[][] {
    if (!gaps.length) return [pts];
    const out: XZ[][] = [];
    let cur: XZ[] = [];
    const flush = () => { if (cur.length >= 2) out.push(cur); cur = []; };
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!;
        const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        // the parameter intervals of this segment inside each gap
        const inside: [number, number][] = [];
        for (const g of gaps) {
            if (L2 < 1e-12) continue;
            const fx = a[0] - g.x, fz = a[1] - g.z;
            const B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - g.r * g.r, D = B * B - 4 * L2 * C;
            if (D <= 0) continue;
            const t0 = (-B - Math.sqrt(D)) / (2 * L2), t1 = (-B + Math.sqrt(D)) / (2 * L2);
            if (t1 <= 0 || t0 >= 1) continue;
            inside.push([Math.max(0, t0), Math.min(1, t1)]);
        }
        inside.sort((p, q) => p[0] - q[0]);
        const at = (t: number): XZ => [a[0] + dx * t, a[1] + dz * t];
        let t = 0;
        if (!cur.length) cur.push(a);
        for (const [t0, t1] of inside) {
            if (t0 > t) cur.push(at(t0));
            if (t0 <= t && cur.length === 1 && t === 0) cur = []; // starts inside a gap
            flush();
            t = Math.max(t, t1);
            if (t < 1) cur.push(at(t));
        }
        if (t < 1) cur.push(b);
    }
    flush();
    return out;
}
