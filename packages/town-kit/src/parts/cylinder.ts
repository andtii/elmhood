import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

/** A cylinder band (open), for rounded glass towers: from y0 to y1 between angles t0 and t1. */
export function cylinder(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y0: number, y1: number, t0: number, t1: number, col: Color, n = 16) {
    for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n, am = (a + b) / 2;
        const P = (t: number, y: number): V3 => f.P(cu + r * Math.cos(t), cv + r * Math.sin(t), y);
        m.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), col, f.N(Math.cos(am), Math.sin(am), 0));
    }
}
