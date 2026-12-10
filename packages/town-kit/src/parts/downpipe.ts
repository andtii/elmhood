import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A downpipe on wall w at a, from y0 up to y1. */
export function downpipe(w: Wall, a: number, y0: number, y1: number, col: Color) {
    w.block(a - 0.05, a + 0.05, y0, y1, 0.06, 0.16, col);
}
