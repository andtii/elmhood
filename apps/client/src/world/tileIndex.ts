// Discovers town content by file convention - no hand-edited registry, so agents adding
// tiles or buildings never touch a shared file.
import type { GenTile } from '@elmhood/town-kit';
import type { Component } from './detail.ts';

const tiles = import.meta.glob<GenTile>('../../../../town/tiles/*/tile.gen.json', { import: 'default' });
const details = import.meta.glob<{ default: Component }>('../../../../town/tiles/*/buildings/*/building.tsx');
const tileLayers = import.meta.glob<{ default: Component }>('../../../../town/tiles/*/tile.tsx');

const idOf = (path: string, re: RegExp) => path.match(re)?.[1] ?? '';

export const tileLoaders = new Map<string, () => Promise<GenTile>>();
for (const [p, load] of Object.entries(tiles)) tileLoaders.set(idOf(p, /tiles\/([^/]+)\/tile\.gen\.json$/), load);

/** tile id -> building id -> lazy detail component */
export const detailLoaders = new Map<string, Map<string, () => Promise<{ default: Component }>>>();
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
