import { type Color, ShapeUtils, Vector2 } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';
import { feltOn } from '../roof-felt.ts';

/** A flat roof slab over a ring (u, v), overhanging by `over`: top, soffit and fascia. */
export function flatRoof(m: MeshBuilder, f: LocalFrame, ring: [number, number][], top: number, over: number, thick: number, colour: Color, under: Color, fascia: Color) {
    const N = ring.length;
    const nrm = (i: number): [number, number] => { const p = ring[i], q = ring[(i + 1) % N]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    const off = ring.map((p, i) => {
        const n0 = nrm((i + N - 1) % N), n1 = nrm(i);
        const k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
        const d = k > 0.2 ? over / k : over;
        return [p[0] + (n0[0] + n1[0]) * d, p[1] + (n0[1] + n1[1]) * d] as [number, number];
    });
    const P = (i: number, yy: number): V3 => f.P(off[i][0], off[i][1], yy);
    const tris = ShapeUtils.triangulateShape(off.map(([u, v]) => new Vector2(u, v)), []);
    const felt = feltOn(off, colour), at = (i: number) => felt?.(off[i][0], off[i][1]);
    for (const [a, b, c] of tris) {
        for (const [q, r] of [[b, c], [c, b]]) {
            m.tri(P(a, top + thick), P(q, top + thick), P(r, top + thick), colour, [0, 1, 0], at(a), at(q), at(r));
            m.tri(P(a, top), P(q, top), P(r, top), under, [0, -1, 0]);
        }
    }
    for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, n = nrm(i);
        m.quad(P(i, top - 0.04), P(j, top - 0.04), P(j, top + thick + 0.03), P(i, top + thick + 0.03), fascia, f.N(n[0], n[1], 0));
    }
}
