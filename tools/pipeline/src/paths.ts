import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const RAW = join(ROOT, 'data/raw');
export const TOWN = join(ROOT, 'town');
export const TILES = join(TOWN, 'tiles');
export const GRID_FILE = join(TOWN, 'grid.json');
export const ROADS_FILE = join(TOWN, 'roads.gen.json');
export const ADDRESSES_FILE = join(TOWN, 'addresses.gen.json');
export const PLACES_FILE = join(TOWN, 'places.gen.json');
/** Älmhult's roofs as measured (build-lm-roofs.ts) */
export const ROOFS_FILE = join(TOWN, 'roofs.gen.json');
/** How far its houses are moved from where the map has them (build-house-offsets.ts) */
export const OFFSETS_FILE = join(TOWN, 'house-offsets.gen.json');
