import { Color } from 'three';
import type { Site } from './site.ts';
import type { TileWall } from './tile-wall.ts';

const STONE = new Color('#8d8b86');

/** Steps and a landing up from the ground to a door at a on wall w whose sill is at y. */
export function stoop(s: Site, w: TileWall, a: number, y: number, wd = 1.6, colour = STONE) {
    const g = s.gnd(w, a, 1.2), n = Math.max(1, Math.round((y - g) / 0.17));
    for (let i = 0; i < n; i++) w.block(a - wd / 2, a + wd / 2, g - 0.2, y - (i * (y - g)) / n, 0, 0.9 + 0.3 * i, colour);
}
