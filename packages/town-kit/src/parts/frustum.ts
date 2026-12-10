import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A square frustum centred at (cu, cv), side s0 at y0 narrowing (or widening) to s1 at y1, turned by `turn`. */
export function frustum(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, s0: number, s1: number, y0: number, y1: number, col: Color, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const corner = (i: number, h: number): [number, number] => {
        const x = (i === 0 || i === 3 ? -1 : 1) * h / 2, z = (i < 2 ? -1 : 1) * h / 2;
        return [cu + x * c - z * s, cv + x * s + z * c];
    };
    for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a0 = corner(i, s0), b0 = corner(j, s0), a1 = corner(i, s1), b1 = corner(j, s1);
        const mu = (a0[0] + b0[0]) / 2 - cu, mv = (a0[1] + b0[1]) / 2 - cv, ml = Math.hypot(mu, mv) || 1;
        const nrm = f.N(mu / ml * (y1 - y0), mv / ml * (y1 - y0), (s0 - s1) / 2);
        m.quad(f.P(...a0, y0), f.P(...b0, y0), f.P(...b1, y1), f.P(...a1, y1), col, nrm);
        m.quad(f.P(...b0, y0), f.P(...a0, y0), f.P(...a1, y1), f.P(...b1, y1), col, [-nrm[0], -nrm[1], -nrm[2]]);
    }
}
