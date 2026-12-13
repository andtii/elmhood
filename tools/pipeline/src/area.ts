// Which part of the world a pipeline run works on: Älmhult (the grid's own area, as always) or one of
// the region's towns (town/region.json) by name. A town's raw data and its whole-town files live
// apart from Älmhult's, so building a town never touches Älmhult's: data/raw/areas/<key>/ and
// town/areas/<key>/ (roads, rail, addresses, places). Pure but for reading the region file.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADDRESSES_FILE, PLACES_FILE, RAW, ROADS_FILE, TOWN } from './paths.ts';
import type { Grid } from './proj.ts';
import type { Region } from './region.ts';
import { areaKey, tilesOf, townTiles } from './town-tiles.ts';

export type Area = {
  /** '' for Älmhult */
  key: string;
  /** z of the town's middle (Älmhult's station: 0), where its rail portals turn from south to north */
  centreZ: number;
  /** the grid, its `area` the tiles to build */
  grid: Grid;
  /** where its raw data is (osm.json, places.json) */
  raw: string;
  roadsFile: string; addressesFile: string; railFile: string; placesFile: string;
};

export { areaKey, townTiles };

/** The area called `name` (undefined: Älmhult, exactly as before). */
export function resolveArea(name: string | undefined, grid: Grid, region: Region, roots = { raw: RAW, town: TOWN }): Area {
  if (!name || areaKey(name) === areaKey(grid.name)) {
    return { key: '', centreZ: 0, grid, raw: roots.raw, roadsFile: roots.town === TOWN ? ROADS_FILE : join(roots.town, 'roads.gen.json'),
      addressesFile: roots.town === TOWN ? ADDRESSES_FILE : join(roots.town, 'addresses.gen.json'), railFile: join(roots.town, 'rail.gen.json'),
      placesFile: roots.town === TOWN ? PLACES_FILE : join(roots.town, 'places.gen.json') };
  }
  const t = region.towns.find((x) => areaKey(x.name) === areaKey(name));
  if (!t) throw new Error(`no town ${name} in town/region.json (${region.towns.map((x) => x.name).join(', ')})`);
  const key = areaKey(t.name), out = join(roots.town, 'areas', key);
  return {
    key, centreZ: t.z, grid: { ...grid, name: t.name, area: townTiles(t, grid.tileSize) }, raw: join(roots.raw, 'areas', key),
    roadsFile: join(out, 'roads.gen.json'), addressesFile: join(out, 'addresses.gen.json'), railFile: join(out, 'rail.gen.json'),
    placesFile: join(out, 'places.gen.json'),
  };
}

/** `--area <name>` from a command line, and the other arguments. */
export function areaArg(argv: string[]): { name: string | undefined; rest: string[] } {
  const i = argv.indexOf('--area');
  if (i < 0) return { name: undefined, rest: argv };
  return { name: argv[i + 1], rest: [...argv.slice(0, i), ...argv.slice(i + 2)] };
}

export const loadRegion = (): Region => JSON.parse(readFileSync(join(TOWN, 'region.json'), 'utf8'));

/** The tile folders (`dirs`, as in town/tiles/) a run over `area` works on: a town's, the ones in its
 *  box; Älmhult's, every one that lies in no other town's box (so its runs never see the towns'). Sorted. */
export const areaTileIds = (area: Area, region: Region, dirs: string[]): string[] =>
  tilesOf(dirs, region.towns, area.key ? '' : area.grid.name, area.grid.tileSize, area.key ? area.grid.area : undefined);
