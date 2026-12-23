// The far map has no centre lines. Follow narrow water one pixel at a time,
// leaving the wider patch of damp grass as banks. Built once in the worker.
import { onTriangles, type Samples } from '../ground/cut.ts';
import { strip, type XZ } from '../ground/strip.ts';

export type Streams = { position: Float32Array; index: Uint32Array; phase: Float32Array };

export function streams(g: Samples, px: number, wet: (x: number, z: number) => boolean, height: (x: number, z: number) => number): Streams | undefined {
    const [x0, z0] = g.origin, size = (g.n - 1) * g.step;
    const pos: number[] = [], idx: number[] = [], phase: number[] = [];
    // Overlap past the bend: both cells clip the same segment at their common edge.
    const paths = new Map<number, XZ[]>();
    const key = ([x, z]: XZ) => (z - z0) * (size + 9 * px) + x - x0;
    const link = (a: XZ, b: XZ) => {
        const k = key(a);
        if (!paths.has(k)) paths.set(k, []);
        paths.get(k)!.push(b);
    };
    const lines: [XZ, XZ][] = [];
    for (let z = z0 - 2.5 * px; z <= z0 + size + 2.5 * px; z += px) {
        for (let x = x0 - 2.5 * px; x <= x0 + size + 2.5 * px; x += px) {
            if (!wet(x, z)) continue;
            for (const [u, v] of [[px, 0], [0, px], [px, px], [-px, px]] as const) {
                if (!wet(x + u, z + v)) continue;
                // No diagonal shortcuts through a bend.
                if (u && v && (wet(x + u, z) || wet(x, z + v))) continue;
                const a: XZ = [x, z], b: XZ = [x + u, z + v];
                link(a, b); link(b, a); lines.push([a, b]);
            }
        }
    }
    const other = (a: XZ, b: XZ) => {
        const joins = paths.get(key(a))!;
        return joins.length === 2 ? joins.find((p) => key(p) !== key(b)) : undefined;
    };
    // Round the stair steps of a raster diagonal, keeping the junctions fixed.
    const smooth = (p: XZ): XZ => {
        const joins = paths.get(key(p))!;
        if (joins.length !== 2) return p;
        const [a, b] = joins as [XZ, XZ];
        // The channel wanders a little within the mapped ten-metre bank.
        const [x, z] = p;
        return [(2 * x + a[0] + b[0]) / 4 + .95 * Math.sin(z * .16),
            (2 * z + a[1] + b[1]) / 4 + .95 * Math.sin(x * .15)];
    };
    for (const [from, to] of lines) {
        const a = smooth(from), b = smooth(to), prev = other(from, to), next = other(to, from);
        // Eight cycles per reach, so the crests meet even on a diagonal.
        const sign = height(...a) >= height(...b) ? 1 : -1;
        const rate = sign * 8 / Math.hypot(a[0] - b[0], a[1] - b[1]);
        for (const quad of strip([a, b], 2.4, 0, prev && smooth(prev), next && smooth(next))) {
            onTriangles(g, quad.map(({ x, z, s, t }) => [x, 0, z, 10 + s * rate, t]), (piece) => {
                const base = pos.length / 3;
                for (const p of piece) {
                    // Just above the bed at the centre, tucked into it along either bank.
                    const edge = .06 + .016 * Math.sin(p[0]! * .81 + p[2]! * .67);
                    pos.push(p[0]!, p[1]! + .045 - edge * Math.abs(p[4]!), p[2]!);
                    phase.push(p[3]!);
                }
                for (let i = 2; i < piece.length; i++) idx.push(base, base + i - 1, base + i);
            });
        }
    }
    if (idx.length) return { position: Float32Array.from(pos), index: Uint32Array.from(idx), phase: Float32Array.from(phase) };
}
