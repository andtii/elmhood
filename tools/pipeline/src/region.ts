// The region round the town (town/region.json): its bounds in the town's frame (metres, x east,
// z = −north), the towns in it that get full tiles, and the pieces it is fetched and built in. Pure.

export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
export type RegionTown = { name: string; x: number; z: number } & Box;
export type Region = Box & {
  /** a town: its tiles are made in full, like Älmhult's */
  towns: RegionTown[];
};

/** The raw data and the far layer are in squares of this many metres. */
export const PIECE = 5000;

export type Piece = Box & { id: string; px: number; py: number };

/** The squares of PIECE m that cover the region, west to east, north to south. id: `<px>_<py>`
 *  (px east, py north, like tiles). */
export function regionPieces(r: Box, size = PIECE): Piece[] {
  const out: Piece[] = [];
  const px0 = Math.floor(r.minX / size), px1 = Math.ceil(r.maxX / size) - 1;
  const py0 = Math.floor(-r.maxZ / size), py1 = Math.ceil(-r.minZ / size) - 1;
  for (let py = py1; py >= py0; py--) for (let px = px0; px <= px1; px++) {
    out.push({ id: `${px}_${py}`, px, py, minX: px * size, maxX: (px + 1) * size, minZ: -(py + 1) * size, maxZ: -py * size });
  }
  return out;
}

/** Whether a point is in a box. */
export const inBox = (b: Box, x: number, z: number) => x >= b.minX && x < b.maxX && z >= b.minZ && z < b.maxZ;
