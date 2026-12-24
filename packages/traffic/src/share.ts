// How many cars a town's bigger roads have, as a share of what their class gives: town/traffic.json, by hand. Pure; Velt compiles it.
import { densityOf, len2, type Path } from './graph.ts';

/** Classes there are (Path.rank), and more: the shares are so many for the roads in Älmhult and then as many for those out in the country. */
export const RANKS = 8;
/** Farther than this from Älmhult's station (m; x 0, z 0) it is out in the country, the villages too. */
export const COUNTRY = 2500;

/** The roads of a class in a town (its key, as town/areas/<key>/; '' Älmhult): which they are, their share, and where that is from.
 *  `rank`: the class as a number (graph.ts, Path.rank); `kind`: OpenStreetMap's word for it, to read by.
 *  `country`: only farther out than COUNTRY. */
export type RoadShare = { town: string; kind: string; rank: number; road: string; country?: boolean; share: number; source: string };
export type TrafficFile = { roads: RoadShare[] };

/** Cars per kilometre of lane at the busiest hour on `p` with these `shares` (none: all). */
export function carsOn(p: Path, shares: number[]): number {
  return shares.length > 0 ? densityOf(p.rank) * shares[len2(p.xs[0], p.zs[0]) > COUNTRY ? p.rank + RANKS : p.rank] : densityOf(p.rank);
}

/** The shares of town `key`, by class (carsOn): 1 where the file has none. */
export function sharesOf(file: TrafficFile, key: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < 2 * RANKS; i++) out.push(1);
  for (const r of file.roads) {
    if (r.town != key) continue;
    if (!(r.country ?? false)) out[r.rank] = r.share;
    out[r.rank + RANKS] = r.share;
  }
  return out;
}
