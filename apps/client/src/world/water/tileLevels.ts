// Each town tile's water areas' levels (town/lakes.gen.json), apart from townWater.ts so the ground's painting
// (ground.ts) can read them without the light worker.
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { segSegDist } from '../../../../../packages/protocol/src/segment.ts';
import { onTriangles } from '../ground/cut.ts';
import { OUTSIDE } from './townLakes.ts';
import lakesFile from '../../../../../town/lakes.gen.json';

const TILES = (lakesFile as { tiles: Record<string, (number | null)[]> }).tiles;

/** Its water areas' levels in their order (null: none), or undefined: no lake with a level in this tile. */
export const tileLevels = (id: string): (number | null)[] | undefined => TILES[id];

/** Only a complete bank can set a level. Leave a crossed path or rail as it was.
 * The tile may also be used for painting without a height grid. */
export function wholePond(t: GenTile, { ring }: GenTile['areas'][number]) {
    const { minX, maxX, minZ, maxZ } = t.bounds;
    if (ring.some(([x, z]) => x <= minX || x >= maxX || z <= minZ || z >= maxZ)) return false;
    const crosses = (pts: [number, number][], gap: number) => pts.some(([x, z], i) =>
        inRing(ring, x, z) || (i > 0 && ring.some((a, j) => segSegDist(a, ring[(j + 1) % ring.length]!, pts[i - 1]!, pts[i]!) <= gap)));
    return !t.roads.some((r) => !r.tunnel && !r.bridge && crosses(r.pts, r.width / 2)) && !t.rails.some((r) => crosses(r.pts, 3));
}

/** Fill only gaps in the lake table. A clipped pond has an unknown opposite bank.
 * A segment is linear within each ground triangle, so its lowest point is at
 * an end or a cut (including the diagonal), even on a long straight bank. */
export function withPonds(t: GenTile, mapped = tileLevels(t.id)) {
    const grid = t.terrain[0]!;
    let levels: (number | null)[] | undefined, k = -1;
    for (const a of t.areas) {
        if (a.kind !== 'water') continue;
        k++;
        if (mapped?.[k] != null) continue;
        if (!wholePond(t, a)) continue;
        let low = Infinity;
        for (const ring of [a.ring, ...(a.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
            const [x, z] = ring[i]!, [u, v] = ring[(i + 1) % ring.length]!;
            const p = [x, 0, z];
            onTriangles(grid, [p, [u, 0, v], p], (piece) => {
                for (const q of piece) low = Math.min(low, q[1]!);
            });
        }
        if (!Number.isFinite(low)) continue;
        levels ??= t.areas.filter((w) => w.kind === 'water').map((_, i) => mapped?.[i] ?? null);
        levels[k] = low - OUTSIDE;
    }
    return levels ?? mapped;
}
