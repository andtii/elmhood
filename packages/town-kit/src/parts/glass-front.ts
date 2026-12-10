import type { Color } from 'three';
import { glaze } from './glaze.ts';
import type { TileWall } from './tile-wall.ts';

/** A showroom front along wall w from a0 to a1: glass from y0 to y1 in bays of about `bay` metres, frames in `frame`. */
export function glassFront(w: TileWall, a0: number, a1: number, y0: number, y1: number, frame: Color, bay = 2.2) {
    glaze(w, (a0 + a1) / 2, y0, a1 - a0, y1 - y0, { frame, cols: Math.max(1, Math.round((a1 - a0) / bay)), bar: 0.07, depth: 0.1 });
}
