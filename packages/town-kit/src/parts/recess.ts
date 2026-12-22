import type { Color } from 'three';
import type { LocalFrame, Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { TileWall } from './tile-wall.ts';

/**
 * A recessed entrance: cuts [a0, a1] x [y0, y1] out of wall w and builds the recess behind it, with
 * a back wall `depth` deep, side cheeks, a ceiling and a floor. Returns the back wall (a runs the
 * same way as w's, from a0) so a door can go on it; call its done() after.
 */
export function recess(m: MeshBuilder, f: LocalFrame, w: Wall, a0: number, a1: number, y0: number, y1: number, depth: number, wallCol: Color, floorCol: Color) {
    w.holes.push([a0, a1, y0, y1]);
    const back = new TileWall(m, f, ...w.uv(a0, -depth), w.tu, w.tv, w.nu, w.nv, a1 - a0);
    back.plain(0, a1 - a0, y0, y1, wallCol);
    w.block(a0, a0 + 0.04, y0, y1, -depth, 0, wallCol);
    w.block(a1 - 0.04, a1, y0, y1, -depth, 0, wallCol);
    w.block(a0, a1, y1 - 0.04, y1, -depth, 0, wallCol);
    w.block(a0, a1, y0 - 0.1, y0, -depth, 0.01, floorCol);
    return back;
}
