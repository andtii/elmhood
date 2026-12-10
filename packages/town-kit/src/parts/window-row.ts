import type { Color } from 'three';
import type { Wall, WindowOptions } from '../hand.ts';

/** Plain window options: one colour of frame, `sashes` lights. */
export const plainWindow = (frame: Color, sashes = 2, more: Partial<WindowOptions> = {}): WindowOptions =>
    ({ casing: frame, sash: frame, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.1, ...more });

/** n windows (width wd, height h, sill at y) spread evenly over [a0, a1] of a wall, none on a slot listed in `skip`. */
export function windowRow(w: Wall, n: number, y: number, wd: number, h: number, o: WindowOptions, a0 = 0, a1 = w.len, skip: number[] = []) {
    for (let i = 0; i < n; i++) {
        const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
        if (!skip.includes(i)) w.window(a, y, wd, h, { ...o, seed: ((a * 7.31 + y * 3.7 + w.ou) % 1 + 1) % 1 });
    }
}
