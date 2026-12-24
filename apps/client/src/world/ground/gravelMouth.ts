// Where a gravel road comes out on asphalt: wheels carry the gravel out, so its edge is ragged. (Loose stones on the asphalt were tried: seen, they look like scraps of paper; in the gravel's own size nobody sees them.) The edge
// is where the gravel's own field (kinds.ts) changes sign; what is laid follows from the place alone, so two tiles agree. Pure, tested.
import { hashString } from '@elmhood/protocol';
import type { XZ } from '@elmhood/town-kit';
import type { Poly } from './cut.ts';
import { FIELD_RES, type Field } from './field.ts';
import { rng } from '../nature/rand.ts';

/** A piece of the edge between gravel and asphalt, and the way out over the asphalt. */
export type Mouth = { a: XZ; b: XZ; out: XZ };
type Kinds = readonly { kind: number; at: Float32Array }[];

/** A kind's field at a place, as `Field.at`. */
export function kindAt(f: Field, at: Float32Array, x: number, z: number): number {
    const n = f.n, fx = Math.min(Math.max((x - f.minX) / FIELD_RES, 0), n - 1.0001), fz = Math.min(Math.max((z - f.minZ) / FIELD_RES, 0), n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
    return (at[k]! * (1 - u) + at[k + 1]! * u) * (1 - v) + (at[k + n]! * (1 - u) + at[k + n + 1]! * u) * v;
}

/** The edges between gravel and asphalt in a tile, a metre's square at a time; not out by the road's own edge, nor where stone lies. */
export function mouthsOf(f: Field, kinds: Kinds | undefined): Mouth[] {
    const gravel = kinds?.find((k) => k.kind === 1)?.at, stone = kinds?.find((k) => k.kind === 2)?.at, out: Mouth[] = [], { n } = f;
    if (!gravel) return out;
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) {
        const k = j * n + i, d = [gravel[k]!, gravel[k + 1]!, gravel[k + n + 1]!, gravel[k + n]!], x = f.minX + i * FIELD_RES, z = f.minZ + j * FIELD_RES;
        if (d.every((v) => v < 0) || d.every((v) => v >= 0)) continue;
        const at = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([u, v]): XZ => [x + u * FIELD_RES, z + v * FIELD_RES]), cross: XZ[] = [];
        for (let e = 0; e < 4; e++) { const p = d[e]!, q = d[(e + 1) % 4]!; if (p < 0 !== q < 0) { const u = p / (p - q), a = at[e]!, b = at[(e + 1) % 4]!; cross.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } }
        if (cross.length !== 2) continue;
        const [a, b] = cross as [XZ, XZ], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.02 || f.at(mx, mz) > -0.12 || (stone && kindAt(f, stone, mx, mz) < 0.5)) continue;
        // (towards where the field rises: off the gravel)
        const gx = d[1]! + d[2]! - d[0]! - d[3]!, gz = d[2]! + d[3]! - d[0]! - d[1]!, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, s = nx * gx + nz * gz < 0 ? -1 : 1;
        out.push({ a, b, out: [nx * s, nz * s] });
    }
    return out;
}

/** How many teeth to a metre of the edge, and how far they reach (m). */
const TEETH = 3, REACH = 0.4;

/** What lies over the asphalt at one piece of edge: a ragged fringe of gravel. `on`: whether a place is asphalt one may lay it on. */
export function fringe({ a, b, out }: Mouth, on: (x: number, z: number) => boolean): Poly[] {
    const teeth = Math.max(1, Math.round(TEETH * Math.hypot(b[0] - a[0], b[1] - a[1]))), polys: Poly[] = [];
    const edge = Array.from({ length: teeth + 1 }, (_, i) => {
        const u = i / teeth, p: XZ = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], w = 0.03 + REACH * rng(hashString(`${p[0].toFixed(2)},${p[1].toFixed(2)}`))() ** 1.6;
        return { p, q: [p[0] + out[0] * w, p[1] + out[1] * w] as XZ };
    });
    for (let i = 0; i < teeth; i++) { const { p, q } = edge[i]!, { p: p1, q: q1 } = edge[i + 1]!; if (on(...q) && on(...q1)) polys.push([[p[0], 0, p[1]], [q[0], 0, q[1]], [q1[0], 0, q1[1]], [p1[0], 0, p1[1]]]); }
    return polys;
}
