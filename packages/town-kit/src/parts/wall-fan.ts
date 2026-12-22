import type { Color } from 'three';
import type { Wall } from '../hand.ts';
import type { FacadeVertex } from '../mesh-builder.ts';

/** A half disc (or any fan) drawn on a wall's face: centre at a, y; angles from t0 to t1 (0 = along the wall, π/2 = up). `fv`: what the building material draws on it. */
export function wallFan(w: Wall, a: number, y: number, r: number, t0: number, t1: number, out: number, col: Color, n = 12, fv?: (a: number, y: number) => FacadeVertex) {
    for (let i = 0; i < n; i++) {
        const p = t0 + ((t1 - t0) * i) / n, q = t0 + ((t1 - t0) * (i + 1)) / n;
        const a0 = a + r * Math.cos(p), y0 = y + r * Math.sin(p), a1 = a + r * Math.cos(q), y1 = y + r * Math.sin(q);
        w.m.tri(w.at(a, y, out), w.at(a0, y0, out), w.at(a1, y1, out), col, w.n, fv?.(a, y), fv?.(a0, y0), fv?.(a1, y1));
    }
}
