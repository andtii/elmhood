// Height lookup across all loaded tiles (bilinear over each tile's sample grid).
import type { GenTile } from '@elmhood/town-kit';
import { TILE_SIZE, tileId, tileOfWorld } from '@elmhood/protocol';
import { platformTopIn } from './ground/platformTop.ts';

const grids = new Map<string, GenTile['terrain'][0]>();
const tiles = new Map<string, GenTile>();

export function registerTerrain(t: GenTile) { grids.set(t.id, t.terrain[0]); tiles.set(t.id, t); }
export function unregisterTerrain(id: string) { grids.delete(id); tiles.delete(id); }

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

export { TILE_SIZE };
