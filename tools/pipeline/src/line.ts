// The railway line through the region (past the kommun's border in the north, Eneryda, Liatorp … Diö … Älmhult, and on south past the border): one track graph
// for the whole of it, which the trains run on between the towns (apps/client/src/trains/). The towns
// keep their own graphs (town/rail.gen.json, town/areas/<key>/rail.gen.json); this one is cut the same
// way (rail.ts), so where it crosses a town it has the same tracks. Pure.
import type { Region } from './region.ts';
import type { Rect } from './clip.ts';

/** The towns the line runs through, north to south. */
export const LINE_TOWNS = ['Eneryda', 'Liatorp', 'Diö', 'Älmhult'];

/** How far west of the towns on it the line runs on its way south (m). */
const WEST = 4000;
/** How far east of them it gets on its way north-east (m). */
const EAST = 8000;

/** The rectangle the line's graph is made over: every town on it, the country between, and the country north and
 *  south of them to the region's edges. What lies farther outside the kommun than BEYOND.line is cut off after (border.ts). */
export function lineRect(region: Region): Rect {
  const ts = region.towns.filter((t) => LINE_TOWNS.includes(t.name));
  if (ts.length !== LINE_TOWNS.length) throw new Error(`town/region.json lacks one of ${LINE_TOWNS.join(', ')}`);
  return {
    minX: Math.min(...ts.map((t) => t.minX)) - WEST, maxX: Math.max(...ts.map((t) => t.maxX)) + EAST,
    minZ: region.minZ, maxZ: region.maxZ,
  };
}
