import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A half-round (barrel) roof over a bay on wall w, centred at a: from o0 to o1 out, springing at y. */
export function barrel(w: Wall, a: number, y: number, r: number, o0: number, o1: number, col: Color, n = 8) {
    for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI, t1 = ((i + 1) / n) * Math.PI, tm = (t0 + t1) / 2;
        const P = (t: number, o: number) => w.at(a + r * Math.cos(t), y + r * Math.sin(t), o);
        const c = Math.cos(tm), [nu, nv] = [w.tu * c, w.tv * c];
        w.m.quad(P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1), col, w.f.N(nu, nv, Math.sin(tm)));
    }
}
