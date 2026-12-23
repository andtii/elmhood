// Height lookup across all loaded tiles (bilinear over each tile's sample grid, gridHeight.ts).
import type { GenTile } from '@elmhood/town-kit';
import { BRIDGES, TILE_SIZE, bridgeHeight, onBridge } from '@elmhood/protocol';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';
import { platformTopIn } from './ground/platformTop.ts';
import { tileAt } from './tileAt.ts';

const grids = new Map<string, GenTile['terrain'][0] & { bed?: (x: number, z: number) => number | null }>();
const tiles = new Map<string, GenTile>();

export function registerTerrain(t: GenTile, bed?: (x: number, z: number) => number | null) { grids.set(t.id, bed ? { ...t.terrain[0], bed } : t.terrain[0]); tiles.set(t.id, t); }
export function unregisterTerrain(id: string) { grids.delete(id); tiles.delete(id); }
/** The loaded tile (x, z) is in, or undefined. */
export function genTileAt(x: number, z: number): GenTile | undefined { return tiles.get(tileAt(x, z)); }

/** The surface of a railway platform at (x, z) in a loaded tile (ground/platforms.ts), else null. */
export function platformTopAt(x: number, z: number): number | null {
    const tile = tiles.get(tileAt(x, z));
    return tile ? platformTopIn(tile, x, z) : null;
}

export function heightAt(x: number, z: number): number | null {
    const g = grids.get(tileAt(x, z));
    if (!g) return null;
    return g.bed?.(x, z) ?? sampleGrid(g, x, z);
}

/** Floors raised over the ground by something in the world (a rink's level pad, skating/Rinks.tsx):
 *  each answers the height of its top at (x, z), or null where it isn't. */
const floors = new Map<string, (x: number, z: number) => number | null>();
export function addFloor(key: string, top: (x: number, z: number) => number | null) { floors.set(key, top); }
export function removeFloor(key: string) { floors.delete(key); }

/** Where someone who lands at (x, z) stands: on the ground, on a raised floor, or on a bridge's deck
 *  where there is no room under it. */
export function standAt(x: number, z: number): number | null {
    let h = heightAt(x, z);
    if (h == null) return h;
    for (const top of floors.values()) { const y = top(x, z); if (y != null && y > h) h = y; }
    for (const b of BRIDGES) {
        const at = onBridge(b, x, z), y = bridgeHeight(b, at.x);
        if (at.x < b.east && at.x > b.west && at.u > b.across.north && at.u < b.across.south && y > h && y - h < NO_ROOM) return y;
    }
    return h;
}
const NO_ROOM = 4;

export { TILE_SIZE, sampleGrid };
