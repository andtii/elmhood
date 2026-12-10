import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A half disc (or any fan) drawn on a wall's face: centre at a, y; angles from t0 to t1 (0 = along the wall, π/2 = up). */
export function wallFan(w: Wall, a: number, y: number, r: number, t0: number, t1: number, out: number, col: Color, n = 12) {
    for (let i = 0; i < n; i++) {
        const p = t0 + ((t1 - t0) * i) / n, q = t0 + ((t1 - t0) * (i + 1)) / n;
        w.m.tri(w.at(a, y, out), w.at(a + r * Math.cos(p), y + r * Math.sin(p), out), w.at(a + r * Math.cos(q), y + r * Math.sin(q), out), col, w.n);
    }
}
