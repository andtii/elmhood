import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { covering, roofCover } from './roof-cover.ts';

/** A ring moved out (or in, with a negative d) by d, corners mitred. */
export function offsetRing(ring: [number, number][], d: number): [number, number][] {
    const N = ring.length;
    const nrm = (i: number): [number, number] => { const p = ring[i], q = ring[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    return ring.map((p, i) => {
        const a = nrm((i + N - 1) % N), b = nrm(i), k = 1 + a[0] * b[0] + a[1] * b[1], t = k > 0.2 ? d / k : d;
        return [p[0] + (a[0] + b[0]) * t, p[1] + (a[1] + b[1]) * t];
    });
}

/** The sloping band of a mansard all round a ring: from the wall line at y0 up to `inset` in at y1. */
export function mansard(m: MeshBuilder, f: LocalFrame, ring: [number, number][], inset: number, y0: number, y1: number, colour: Color, cover = roofCover(colour, (y1 - y0) / inset)) {
    const top = offsetRing(ring, -inset), run = Math.hypot(inset, y1 - y0), fv = covering(cover, run);
    for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, p = ring[i], q = ring[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const nrm = f.N(-(q[1] - p[1]) / L * (y1 - y0), (q[0] - p[0]) / L * (y1 - y0), inset);
        const along = (c: [number, number]) => ((c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1])) / L;
        m.quad(f.P(...p, y0), f.P(...q, y0), f.P(...top[j], y1), f.P(...top[i], y1), colour, nrm, fv(0, 0), fv(L, 0), fv(along(top[j]), run), fv(along(top[i]), run));
    }
    return top;
}
