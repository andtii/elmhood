// A cut can end on a triangle's side. Its other triangle must use that corner
// as well, even if it wasn't itself cut. Work in double precision before the
// world positions are rounded to the GPU's floats.
import { nearestOnSeg } from '../../../../../packages/protocol/src/segment.ts';
import type { XZ } from './strip.ts';

export function conform(pos: number[], triangles: number[], bedStart: number, step: number, keep: (x: number, z: number) => boolean, submerged: (vertex: number) => boolean) {
    // Match by plan position. At a shared grid corner a sloping trapezoid
    // clipped in two different orders can give two different drops. The
    // deeper one wins, including where two channels meet.
    const corners = new Map<number, Map<number, number>>();
    const canonical = new Map<number, number>();
    const id = (v: number) => {
        const known = canonical.get(v);
        if (known != null) return known;
        const x = Math.round(pos[3 * v]! * 1e6), z = Math.round(pos[3 * v + 2]! * 1e6);
        let row = corners.get(x);
        if (!row) corners.set(x, row = new Map());
        const a = row.get(z) ?? v;
        // Preserve the full coordinates for the collinearity test. A clipped
        // border on the world axes may differ from zero by a rounding bit.
        if (x === 0) pos[3 * v] = 0;
        if (z === 0) pos[3 * v + 2] = 0;
        row.set(z, a);
        canonical.set(v, a);
        pos[3 * a + 1] = Math.min(pos[3 * a + 1]!, pos[3 * v + 1]!);
        return a;
    };
    const point = (v: number): XZ => [pos[3 * v]!, pos[3 * v + 2]!];
    const edge = (a: number, b: number) => Math.min(a, b) * pos.length + Math.max(a, b);
    const flat = (a: number, b: number, c: number) => {
        const ax = pos[3 * a]!, az = pos[3 * a + 2]!;
        return Math.abs((pos[3 * b]! - ax) * (pos[3 * c + 2]! - az) - (pos[3 * b + 2]! - az) * (pos[3 * c]! - ax)) < 1e-10;
    };
    const open = new Set<number>();
    const mark = (a: number, b: number) => {
        const k = edge(a, b);
        if (!open.delete(k)) open.add(k);
    };
    for (let i = 0; i < triangles.length; i += 3) {
        const a = id(triangles[i]!), b = id(triangles[i + 1]!), c = id(triangles[i + 2]!);
        if (flat(a, b, c)) continue;
        mark(a, b); mark(b, c); mark(c, a);
    }
    const bins = new Map<number, Set<number>>();
    const bucket = (x: number, z: number) => Math.floor(x / step) * 65536 + Math.floor(z / step);
    for (const k of open) for (const v of [Math.floor(k / pos.length), k % pos.length]) {
        const key = bucket(...point(v));
        if (!bins.has(key)) bins.set(key, new Set());
        bins.get(key)!.add(v);
    }
    const drawn: number[] = [], hidden: number[] = [];
    let out = drawn;
    const inside = (v: number) => keep(pos[3 * v]!, pos[3 * v + 2]!);
    // Split only the three original sides. Each new diagonal already has
    // both neighbours. Splitting it again can cycle on near-collinear points.
    function add(a: number, b: number, c: number) {
        if (flat(a, b, c) || !inside(a) || !inside(b) || !inside(c)) return;
        const begin = out.length;
        out.push(a, b, c);
        for (let s = 0; s < 3; s++) {
            if (open.has(edge(a, b))) {
                const p = point(a), q = point(b), bin = bucket(...p);
                const along: { t: number; v: number }[] = [];
                for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
                    const set = bins.get(bin + i * 65536 + j);
                    if (!set) continue;
                    for (const v of set) {
                        if (v === a || v === b || v === c) continue;
                        const { t, d } = nearestOnSeg(...point(v), p, q);
                        if (t > 0 && t < 1 && d < 1e-8) along.push({ t, v });
                    }
                }
                if (along.length) {
                    // Exactly one of the pieces so far still has a -> b.
                    const end = out.length;
                    for (let k = begin; k < end; k++) {
                        const first = k - k % 3, next = first + (k + 1) % 3;
                        if (out[k] !== a || out[next] !== b) continue;
                        const opposite = out[first + (k + 2) % 3]!;
                        let last = a;
                        for (const { v } of along.toSorted((l, r) => l.t - r.t)) {
                            if (flat(last, v, opposite) || flat(v, b, opposite)) continue;
                            out.push(last, v, opposite);
                            last = v;
                        }
                        out[k] = last;
                        break;
                    }
                }
            }
            const n = a; a = b; b = c; c = n;
        }
    }
    let start = 0;
    for (let i = 0; i < triangles.length; i += 3) {
        if (i === bedStart) start = drawn.length;
        const a = triangles[i]!, b = triangles[i + 1]!, c = triangles[i + 2]!;
        // Before welding: a vertex shared at a fork may belong to a dry
        // bank on one side and a submerged bed on the other.
        out = i >= bedStart && submerged(a) && submerged(b) && submerged(c) ? hidden : drawn;
        add(id(a), id(b), id(c));
    }
    return { index: Uint32Array.from(drawn.concat(hidden)), bedStart: start, drawn: drawn.length };
}
