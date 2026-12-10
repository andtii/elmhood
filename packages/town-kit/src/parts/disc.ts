import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A flat disc (fan) at height y, for the roof of a round tower. */
export function disc(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y: number, t0: number, t1: number, col: Color, n = 16) {
    for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n;
        m.tri(f.P(cu, cv, y), f.P(cu + r * Math.cos(b), cv + r * Math.sin(b), y), f.P(cu + r * Math.cos(a), cv + r * Math.sin(a), y), col, [0, 1, 0]);
        m.tri(f.P(cu, cv, y), f.P(cu + r * Math.cos(a), cv + r * Math.sin(a), y), f.P(cu + r * Math.cos(b), cv + r * Math.sin(b), y), col, [0, 1, 0]);
    }
}
