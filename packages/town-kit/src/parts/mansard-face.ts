import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { covering, roofCover } from './roof-cover.ts';

type UV = readonly [number, number];

/**
 * One face of a mansard: a steep slope from the wall line p0→p1 at y0 up to the set-back line
 * q0→q1 at y1. With `seam`, standing seams run up the slope every 0.5 m.
 */
export function mansardFace(m: MeshBuilder, f: LocalFrame, p0: UV, p1: UV, q0: UV, q1: UV, y0: number, y1: number, colour: Color, seam?: Color) {
    const du = p1[0] - p0[0], dv = p1[1] - p0[1], L = Math.hypot(du, dv) || 1;
    const n: UV = [-dv / L, du / L];                       // outward, as for a wall running p0→p1 left to right seen from outside
    const d = Math.hypot(q0[0] - p0[0], q0[1] - p0[1]);
    const nrm = f.N(n[0] * (y1 - y0), n[1] * (y1 - y0), d);
    const run = Math.hypot(d, y1 - y0), fv = covering(seam ? 0 : roofCover(colour, d ? (y1 - y0) / d : 9), run);
    const along = (q: UV) => ((q[0] - p0[0]) * du + (q[1] - p0[1]) * dv) / L;
    m.quad(f.P(p0[0], p0[1], y0), f.P(p1[0], p1[1], y0), f.P(q1[0], q1[1], y1), f.P(q0[0], q0[1], y1), colour, nrm, fv(0, 0), fv(L, 0), fv(along(q1), run), fv(along(q0), run));
    m.quad(f.P(p1[0], p1[1], y0), f.P(p0[0], p0[1], y0), f.P(q0[0], q0[1], y1), f.P(q1[0], q1[1], y1), colour, [-nrm[0], -nrm[1], -nrm[2]]);
    if (!seam) return;
    const lerp = (a: UV, b: UV, t: number): UV => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const n0 = Math.floor(L / 0.5);
    for (let i = 1; i < n0; i++) {
        const t = i / n0, a = lerp(p0, p1, t), b = lerp(q0, q1, t), w = 0.012 / L, o = 0.02;
        const a2 = lerp(p0, p1, t + w), b2 = lerp(q0, q1, t + w);
        m.quad(f.P(a[0] + n[0] * o, a[1] + n[1] * o, y0), f.P(a2[0] + n[0] * o, a2[1] + n[1] * o, y0), f.P(b2[0] + n[0] * o, b2[1] + n[1] * o, y1), f.P(b[0] + n[0] * o, b[1] + n[1] * o, y1), seam, nrm);
    }
}
