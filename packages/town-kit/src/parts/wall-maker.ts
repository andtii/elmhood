import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { TileWall } from './tile-wall.ts';

/** Walls of one building: wall(ou, ov, nu, nv, len) starts at the left end seen from outside. */
export function wallMaker(body: MeshBuilder, f: LocalFrame) {
    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    return { walls, wall };
}
