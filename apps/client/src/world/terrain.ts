// Height lookup across all loaded tiles (bilinear over each tile's sample grid).
import type { GenTile } from '@elmhood/town-kit';
import { BRIDGES, TILE_SIZE, bridgeHeight, onBridge, tileId, tileOfWorld } from '@elmhood/protocol';
import { platformTopIn } from './ground/platformTop.ts';

const grids = new Map<string, GenTile['terrain'][0]>();
const tiles = new Map<string, GenTile>();

export function registerTerrain(t: GenTile) { grids.set(t.id, t.terrain[0]); tiles.set(t.id, t); }
export function unregisterTerrain(id: string) { grids.delete(id); tiles.delete(id); }
/** The loaded tile (x, z) is in, or undefined. */
export function genTileAt(x: number, z: number): GenTile | undefined { const t = tileOfWorld(x, z); return tiles.get(tileId(t.tx, t.ty)); }

/** The surface of a railway platform at (x, z) in a loaded tile (ground/platforms.ts), else null. */
export function platformTopAt(x: number, z: number): number | null {
    const t = tileOfWorld(x, z), tile = tiles.get(tileId(t.tx, t.ty));
    return tile ? platformTopIn(tile, x, z) : null;
}

export function heightAt(x: number, z: number): number | null {
    const t = tileOfWorld(x, z);
    const g = grids.get(tileId(t.tx, t.ty));
    if (!g) return null;
    return sampleGrid(g, x, z);
}

export function sampleGrid(g: GenTile['terrain'][0], x: number, z: number): number {
    const fx = Math.min(Math.max((x - g.origin[0]) / g.step, 0), g.n - 1.0001);
    const fz = Math.min(Math.max((z - g.origin[1]) / g.step, 0), g.n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const h = g.heights, n = g.n;
    // matches the triangle split used by the terrain mesh (diagonal from (i,j) to (i+1,j+1))
    const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
    return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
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

export { TILE_SIZE };
