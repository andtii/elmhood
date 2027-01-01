// Height lookup across all loaded tiles (bilinear over each tile's sample grid, gridHeight.ts).
import type { GenTile } from '@elmhood/town-kit';
import { BRIDGES, TILE_SIZE, bridgeHeight, onBridge } from '@elmhood/protocol';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';
import { platformTopIn } from './ground/platformTop.ts';
import { UPRIGHT } from '../kuller/upright.ts';
import { tileAt } from './tileAt.ts';

// null marks a light cell showing the original meadow instead of brooks.
type Bed = ((x: number, z: number) => number | null) | null;
const grids = new Map<string, GenTile['terrain'][0] & { bed?: Bed }>();
const tiles = new Map<string, GenTile>();

export function registerTerrain(t: GenTile, bed?: Bed) { grids.set(t.id, bed !== undefined ? { ...t.terrain[0], bed } : t.terrain[0]); tiles.set(t.id, t); }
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

/** Draw a walker on the local surface when one device has a brook and
 * the other has meadow. Keep raised floors, jumps and rides at their own height. */
export function walkerY(x: number, y: number, z: number, anim: string): number {
    if (!UPRIGHT.has(anim)) return y;
    const g = grids.get(tileAt(x, z));
    if (g?.bed === undefined) return y;
    if (g.bed === null) {
        const grass = sampleGrid(g, x, z);
        return y < grass && y >= grass - .55 ? grass : y;
    }
    const bed = g.bed(x, z);
    return bed != null && y > bed && Math.abs(y - sampleGrid(g, x, z)) < .07 ? bed : y;
}

/** Floors raised over the ground by something in the world (a rink's level pad, skating/Rinks.tsx):
 *  each answers the height of its top at (x, z), or null where it isn't. */
const floors = new Map<string, (x: number, z: number) => number | null>();
export function addFloor(key: string, top: (x: number, z: number) => number | null) { floors.set(key, top); raised.version++; }
/** Counts the floors up as they come: a player already there may stand under the newest (`floorOver`). */
export const raised = { version: 0 };
/** The raised floor somebody whose feet are at (x, y, z) stands under, in the ground it was laid over: its top, else null. Not one
 *  with room for a person below it. */
export function floorOver(x: number, y: number, z: number): number | null {
    let h: number | null = null;
    for (const top of floors.values()) { const f = top(x, z); if (f != null && f > y && f - y < NO_ROOM && (h == null || f > h)) h = f; }
    return h;
}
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
