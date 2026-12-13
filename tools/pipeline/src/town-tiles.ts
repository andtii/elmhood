// Älmhult's own tiles in a checkout: every tile folder in town/tiles that lies in none of the region's
// towns' boxes (town/region.json). For the town-wide files and build-time data that are Älmhult's
// alone (places, buses, the walking network, the map), so a town of the region never changes them.
// Reads only the files under `root` (no paths.ts), so the client's tests may import it too.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type TileBox = { txMin: number; txMax: number; tyMin: number; tyMax: number };
type Town = { name: string; minX: number; maxX: number; minZ: number; maxZ: number };

/** A town's key: its name in plain lower-case letters (Diö -> dio). */
export const areaKey = (name: string) => name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');

/** The tiles of a town's box (its edges on the tile grid). */
export function townTiles(t: Town, size: number): TileBox {
  return { txMin: Math.floor(t.minX / size), txMax: Math.ceil(t.maxX / size) - 1, tyMin: Math.floor(-t.maxZ / size), tyMax: Math.ceil(-t.minZ / size) - 1 };
}

export const isTileDir = (d: string) => /^[+-]\d+_[+-]\d+$/.test(d);
export const inTiles = (b: TileBox, tx: number, ty: number) => tx >= b.txMin && tx <= b.txMax && ty >= b.tyMin && ty <= b.tyMax;
const txy = (d: string) => d.split('_').map(Number) as [number, number];

/** Of the tile folders `dirs`, those in `box` (a town's), or with no box those in no other town's
 *  box than `home`'s (Älmhult's). Sorted. */
export function tilesOf(dirs: string[], towns: Town[], home: string, size: number, box?: TileBox): string[] {
  const others = towns.filter((t) => areaKey(t.name) !== areaKey(home)).map((t) => townTiles(t, size));
  return dirs.filter(isTileDir).filter((d) => (box ? inTiles(box, ...txy(d)) : !others.some((b) => inTiles(b, ...txy(d))))).sort();
}

/** Älmhult's own tiles under the checkout `root`. */
export function almhultTileIds(root: string): string[] {
  const grid = JSON.parse(readFileSync(join(root, 'town/grid.json'), 'utf8')) as { name: string; tileSize: number };
  const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: Town[] };
  return tilesOf(readdirSync(join(root, 'town/tiles')), region.towns, grid.name, grid.tileSize);
}

/** The tiles of the region's town `key` (its folder in town/areas/) under the checkout `root`. */
export function townTileIds(root: string, key: string): string[] {
  const grid = JSON.parse(readFileSync(join(root, 'town/grid.json'), 'utf8')) as { name: string; tileSize: number };
  const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: Town[] };
  const t = region.towns.find((x) => areaKey(x.name) === key);
  if (!t) throw new Error(`no town ${key} in town/region.json`);
  return tilesOf(readdirSync(join(root, 'town/tiles')), region.towns, grid.name, grid.tileSize, townTiles(t, grid.tileSize));
}

/** The towns of the region with data of their own under `root` (town/areas/<key>/), sorted. */
export const townKeys = (root: string): string[] => {
  const dir = join(root, 'town/areas');
  return existsSync(dir) ? readdirSync(dir).filter((k) => existsSync(join(dir, k, 'roads.gen.json'))).sort() : [];
};
