import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A straight flight of steps out from wall w between a0 and a1, from the ground gy up to y, drawn in `m`; its blocks go `foot` into the ground. */
export function steps(w: Wall, a0: number, a1: number, gy: number, y: number, col: Color, tread = 0.33, rise = 0.16, out0 = 0, foot = 0.1, m = w.m) {
    const n = Math.max(1, Math.round((y - gy) / rise));
    for (let i = 0; i < n; i++) w.block(a0, a1, gy - foot, y - (i * (y - gy)) / n, out0, out0 + tread * (i + 1), col, m);
}
