// Is there room for a thing in a yard: all of it on the right kind of ground, level, inside the tile, and clear of the houses, the ways,
// the railway and what the map and others have put there. Used by the works' yards and the flats' (worksYard.ts, flatYard.ts). Pure.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from './terrain.ts';
import type { Site } from './site.ts';

/** A thing's middle, the way its long side runs, and half its length and half its width, a little air counted in (m). */
export type Spot = { x: number; z: number; angle: number; half: readonly [number, number] };
export type Clear = {
    /** may it lie on this ground */ land: (x: number, z: number) => boolean;
    /** so far off a road's or a path's edge, a fence, a tree or a lamp (m) */ ways: number; barriers: number; points: number;
    /** what stands there already, and how far off it one keeps */ taken?: readonly { x: number; z: number; r: number }[]; gap?: (r: number) => number;
};
/** The ground under a thing is as level as this (m). */
const LEVEL = 0.3;

export function hasRoom(t: Pick<GenTile, 'bounds' | 'terrain'>, near: Site, { x, z, angle, half: [hl, hw] }: Spot, { land, ways, barriers, points, taken = [], gap = (r) => r }: Clear): boolean {
    const g = t.terrain[0], rad = Math.hypot(hl, hw), c = Math.cos(angle), s = Math.sin(angle), { minX, maxX, minZ, maxZ } = t.bounds;
    if (!g || near.onRoad(x, z, rad + ways) || near.atBarrier(x, z, rad + barriers) || near.onTrack(x, z, rad + 5) || taken.some((q) => Math.hypot(q.x - x, q.z - z) < gap(q.r) + rad)) return false;
    const foot = sampleGrid(g, x, z);
    return near.points.every(({ it: p }) => Math.hypot(p[0] - x, p[1] - z) > rad + points) && CORNERS.every(([u, v]) => {
        const px = x + c * u * hl - s * v * hw, pz = z + s * u * hl + c * v * hw;
        return px > minX && px < maxX && pz > minZ && pz < maxZ && !near.inHouse(px, pz) && land(px, pz) && Math.abs(sampleGrid(g, px, pz) - foot) < LEVEL;
    });
}
const CORNERS: readonly XZ[] = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]];
