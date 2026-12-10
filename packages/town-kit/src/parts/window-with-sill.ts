import type { Color } from 'three';
import type { Wall, WindowOptions } from '../hand.ts';

/** A window with a sill below it (sill colour col, projecting `out`). */
export function windowWithSill(w: Wall, a: number, y: number, wd: number, h: number, o: WindowOptions, col: Color, out = 0.08) {
    w.window(a, y, wd, h, o);
    w.block(a - wd / 2 - 0.05, a + wd / 2 + 0.05, y - 0.07, y, -0.02, out, col);
}
