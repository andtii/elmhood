// The town grid. World space is metres in a local frame anchored at Älmhult station:
//   world.x =  (E - E0)   east
//   world.y =  height above sea level (metres, RH2000)
//   world.z = -(N - N0)   north is -z (three.js convention, y up)
// where E/N are SWEREF 99 TM (EPSG:3006). Tiles are TILE_SIZE squares indexed in map
// terms: tx grows east, ty grows north. Ids look like "+3_-2" so they sort and read well.
//
// Mirrored in server/src/grid.velt: keep both in step.

export const TILE_SIZE = 250;

export type TileCoord = { tx: number; ty: number };

const sign = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);

export function tileId(tx: number, ty: number): string {
  return `${sign(tx)}_${sign(ty)}`;
}

export function parseTileId(id: string): TileCoord {
  const m = /^([+-]\d+)_([+-]\d+)$/.exec(id);
  if (!m) throw new Error(`bad tile id: ${id}`);
  return { tx: Number(m[1]), ty: Number(m[2]) };
}

/** Tile containing world point (x, z). */
export function tileOfWorld(x: number, z: number): TileCoord {
  return { tx: Math.floor(x / TILE_SIZE), ty: Math.floor(-z / TILE_SIZE) };
}

/** World-space bounds of a tile: x in [minX, maxX), z in (minZ, maxZ]. */
export function tileBounds(tx: number, ty: number) {
  return {
    minX: tx * TILE_SIZE,
    maxX: (tx + 1) * TILE_SIZE,
    minZ: -(ty + 1) * TILE_SIZE,
    maxZ: -ty * TILE_SIZE,
  };
}

/** Chebyshev distance in tiles. */
export function tileDistance(a: TileCoord, b: TileCoord): number {
  return Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
}

/** All tiles within `radius` tiles of `c` (radius 1 = the 3×3 neighbourhood). */
export function tilesAround(c: TileCoord, radius: number): TileCoord[] {
  const out: TileCoord[] = [];
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) out.push({ tx: c.tx + dx, ty: c.ty + dy });
  return out;
}
