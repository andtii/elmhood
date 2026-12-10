import type { Color } from 'three';
import type { Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A Juliet railing across a window: frame and a diamond lattice of flat bars. */
export function latticeRail(m: MeshBuilder, w: Wall, a: number, y0: number, wd: number, h: number, col: Color, out = 0.1) {
    const a0 = a - wd / 2, a1 = a + wd / 2, bar = 0.022;
    w.block(a0, a1, y0 + h - 0.03, y0 + h, out - 0.02, out + 0.02, col);
    w.block(a0, a1, y0, y0 + 0.03, out - 0.02, out + 0.02, col);
    for (const e of [a0, a1 - 0.03]) w.block(e, e + 0.03, y0, y0 + h, out - 0.02, out + 0.02, col);
    const cell = h / 2;
    for (const s of [1, -1]) {
        // bars x = x0 + s (y - y0) at 45°, clipped to the frame
        for (let x0 = a0 - h; x0 <= a1 + h; x0 += cell) {
            const xAt = (y: number) => x0 + s * (y - y0);
            // the part of the bar whose x lies inside [a0, a1]
            const lo = s > 0 ? y0 + (a0 - x0) : y0 + (x0 - a1), hi = s > 0 ? y0 + (a1 - x0) : y0 + (x0 - a0);
            const ya = Math.max(y0, lo), yb = Math.min(y0 + h, hi);
            if (yb - ya < 0.04) continue;
            const xa = xAt(ya), xb = xAt(yb);
            m.quad(w.at(xa - bar / 2, ya, out), w.at(xa + bar / 2, ya, out), w.at(xb + bar / 2, yb, out), w.at(xb - bar / 2, yb, out), col, w.n);
        }
    }
}
