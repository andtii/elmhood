import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

/** A point or a profile point in a frame's (u, v) plane, or (radius, height). */
export type UV = [number, number];

/** A round thing turned about the upright through (cu, cv): `profile` is (radius, height) from the bottom up; a radius of 0 closes it in a point. */
export function lathe(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, profile: readonly UV[], col: Color, sides = 10) {
    for (let k = 0; k + 1 < profile.length; k++) {
        const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
        for (let i = 0; i < sides; i++) {
            const t0 = (i / sides) * Math.PI * 2, t1 = ((i + 1) / sides) * Math.PI * 2, tm = (t0 + t1) / 2;
            const P = (r: number, t: number, y: number): V3 => f.P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, y);
            const n = f.N(Math.cos(tm) * (y1 - y0), Math.sin(tm) * (y1 - y0), r0 - r1);
            if (r1 < 0.01) m.tri(P(r0, t0, y0), P(r0, t1, y0), P(0, 0, y1), col, n);
            else m.quad(P(r0, t0, y0), P(r0, t1, y0), P(r1, t1, y1), P(r1, t0, y1), col, n);
        }
    }
}
