// The bicycle stands of a tile (mapped ones, and the pipeline's by doors), their places and the
// bicycles that live there. Pure: heights are found in the tile worker (world/tileWork.ts).
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../world/terrain.ts';
import { FRONT, REAR, stance, type Under } from './pose.ts';
import { surfaceTops, type Surface } from '../world/ground/tops.ts';

export type { Surface };
import { slotsIn, standAt, standsOf, type Stand } from './slots.ts';

export { slotsIn, standAt, standsOf };
export type { Stand };

/** Puts stands and their bicycles on the ground: the terrain, or the pavement over it. */
export function groundStands(stands: Stand[], grid: GenTile['terrain'][0], surfaces: (Surface | null)[]) {
    // every point asked about: the stands, and where the wheels are
    const xs: number[] = [], zs: number[] = [], top: number[] = [], at = new Map<string, number>();
    const key = (x: number, z: number) => `${x.toFixed(4)},${z.toFixed(4)}`;
    const ask = (x: number, z: number) => {
        const k = key(x, z);
        if (at.has(k)) return;
        at.set(k, xs.length);
        xs.push(x); zs.push(z); top.push(sampleGrid(grid, x, z));
    };
    for (const s of stands) {
        ask(s.x, s.z);
        for (const b of s.slots) for (const d of [FRONT, REAR]) ask(b.x + Math.sin(b.a) * d, b.z + Math.cos(b.a) * d);
    }
    if (!xs.length) return;
    const tops = surfaceTops(xs, zs, grid, surfaces);
    for (let i = 0; i < tops.length; i++) top[i] = tops[i]!;
    const under: Under = (x, _, z) => top[at.get(key(x, z))!] ?? null;
    for (const s of stands) {
        s.y = under(s.x, 0, s.z)!;
        for (const b of s.slots) stance(under, b.x, 0, b.z, b.a, b);
    }
}
