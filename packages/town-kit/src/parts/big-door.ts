import type { Color } from 'three';
import type { TileWall } from './tile-wall.ts';

/** A garage, roller or sectional door wd wide and h high at a on wall w, from y: a plain leaf with panel lines and a frame. */
export function bigDoor(w: TileWall, a: number, y: number, wd: number, h: number, colour: Color) {
    const line = colour.clone().multiplyScalar(0.72);
    w.holes.push([a - wd / 2, a + wd / 2, y, y + h]);
    w.block(a - wd / 2, a + wd / 2, y, y + h, -0.14, -0.1, colour);
    for (let k = 1; k * 0.55 < h; k++) w.block(a - wd / 2, a + wd / 2, y + k * 0.55, y + k * 0.55 + 0.025, -0.1, -0.095, line);
    for (const e of [a - wd / 2 - 0.08, a + wd / 2]) w.block(e, e + 0.08, y, y + h + 0.08, -0.14, 0.04, line);
    for (const k of [y + h, y - 0.08]) w.block(a - wd / 2, a + wd / 2, k, k + 0.08, -0.14, 0.04, line);
}
