import type { Color } from 'three';
import type { Wall, WindowOptions } from '../hand.ts';
import { windowWithSill } from './window-with-sill.ts';
import { wallFan } from './wall-fan.ts';

/** A window with a round head: the rectangular window, then a glazed half-round fanlight in a casing above it. */
export function archWindow(w: Wall, a: number, y: number, wd: number, h: number, o: WindowOptions, casing: Color, glass: Color, sill?: Color) {
    if (sill) windowWithSill(w, a, y, wd, h, o, sill); else w.window(a, y, wd, h, o);
    const top = y + h, r = wd / 2;
    wallFan(w, a, top, r + 0.09, 0, Math.PI, 0.02, casing);
    wallFan(w, a, top, r - 0.03, 0, Math.PI, 0.025, glass);
    w.block(a - 0.025, a + 0.025, top, top + r - 0.04, 0.03, 0.045, casing);
}
