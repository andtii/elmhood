import type { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

/** An outdoor spiral stair round a pole at (cu, cv): treads from y0 up to y1, turning `turns`. */
export function spiralStair(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y0: number, y1: number, col: Color, turns = 2.5, start = 0) {
    const rise = 0.19, n = Math.max(4, Math.round((y1 - y0) / rise)), step = (turns * Math.PI * 2) / n;
    frameBox(m, f, cu - 0.07, cu + 0.07, cv - 0.07, cv + 0.07, y0, y1 + 1.0, col);
    for (let i = 0; i < n; i++) {
        const t0 = start + i * step, t1 = t0 + step * 1.1, y = y0 + (i + 1) * ((y1 - y0) / n);
        const P = (t: number, rr: number, yy: number): V3 => f.P(cu + rr * Math.cos(t), cv + rr * Math.sin(t), yy);
        m.tri(P(t0, 0.08, y), P(t1, r, y), P(t0, r, y), col, [0, 1, 0]);
        m.tri(P(t0, 0.08, y), P(t1, 0.08, y), P(t1, r, y), col, [0, 1, 0]);
        m.quad(P(t0, r, y - 0.04), P(t1, r, y - 0.04), P(t1, r, y), P(t0, r, y), col, f.N(Math.cos(t0), Math.sin(t0), 0));
        // a baluster at the outer edge, and a piece of the handrail
        const bu = cu + (r - 0.03) * Math.cos(t0), bv = cv + (r - 0.03) * Math.sin(t0);
        frameBox(m, f, bu - 0.015, bu + 0.015, bv - 0.015, bv + 0.015, y, y + 0.95, col);
        const yn = y + (y1 - y0) / n;
        m.quad(P(t0, r - 0.01, y + 0.92), P(t1, r - 0.01, yn + 0.92), P(t1, r - 0.01, yn + 0.97), P(t0, r - 0.01, y + 0.97), col, f.N(Math.cos(t0), Math.sin(t0), 0));
    }
}
