// Discovers town content by file convention - no hand-edited registry, so agents adding
// tiles or buildings never touch a shared file.
import { refineBuildings, type GenTile } from '@elmhood/town-kit';
import type { Component, DetailModule } from './detail.ts';
import type { StreetData } from './ground/streetPaint.ts';
import { loadPlaces } from '../places/store.ts';
import { clearTrees, type Clearing } from './nature/clearings.ts';

const tiles = import.meta.glob<GenTile>('../../../../town/tiles/*/tile.gen.json', { import: 'default' });
const streetFiles = import.meta.glob<StreetData>('../../../../town/tiles/*/streets.gen.json', { import: 'default' });
const details = import.meta.glob<DetailModule>('../../../../town/tiles/*/buildings/*/building.tsx');
const tileLayers = import.meta.glob<{ default: Component }>('../../../../town/tiles/*/tile.tsx');
const clearingFiles = import.meta.glob<Clearing[]>('../../../../town/tiles/*/clearings.ts', { import: 'clearings', eager: true });

const idOf = (path: string, re: RegExp) => path.match(re)?.[1] ?? '';

/** tile id -> where its scattered trees must not stand (town/tiles/<id>/clearings.ts) */
export const clearingsByTile = new Map<string, Clearing[]>();
for (const [p, cs] of Object.entries(clearingFiles)) clearingsByTile.set(idOf(p, /tiles\/([^/]+)\/clearings\.ts$/), cs);

/** What is painted on a tile's streets (tools/pipeline/src/streets.ts), loaded with the tile. */
export const streetData = new Map<string, StreetData>();

/** A tile's data, with its clearings already applied (nature/clearings.ts), and its houses of
 *  different heights, its sheds and its terraces (town-kit's house-look.ts). */
export const tileLoaders = new Map<string, () => Promise<GenTile>>();
for (const [p, load] of Object.entries(tiles)) {
    const id = idOf(p, /tiles\/([^/]+)\/tile\.gen\.json$/);
    const streets = streetFiles[p.replace(/tile\.gen\.json$/, 'streets.gen.json')];
    tileLoaders.set(id, async () => {
        const [t, s] = await Promise.all([load(), streets?.(), loadPlaces().catch(() => [])]);
        if (s) streetData.set(id, s);
        const tile = clearTrees(t, clearingsByTile.get(id) ?? []), hand = detailLoaders.get(id);
        return { ...tile, buildings: refineBuildings(tile.buildings, (b) => !!hand?.has(b)) };
    });
}

/** tile id -> building id -> lazy detail component */
export const detailLoaders = new Map<string, Map<string, () => Promise<DetailModule>>>();
for (const [p, load] of Object.entries(details)) {
    const m = p.match(/tiles\/([^/]+)\/buildings\/([^/]+)\/building\.tsx$/);
    if (!m) continue;
    if (!detailLoaders.has(m[1])) detailLoaders.set(m[1], new Map());
    detailLoaders.get(m[1])!.set(m[2], load);
}

export const tileLayerLoaders = new Map<string, () => Promise<{ default: Component }>>();
for (const [p, load] of Object.entries(tileLayers)) tileLayerLoaders.set(idOf(p, /tiles\/([^/]+)\/tile\.tsx$/), load);

/** Loaded tile data, kept outside signals (big arrays must not be deep-proxied). */
export const tileData = new Map<string, GenTile>();
