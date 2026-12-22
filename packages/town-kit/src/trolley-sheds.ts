// The trolley shelters of the big shops' car parks. Lantmäteriet's map has them as small buildings without a use, which would
// be drawn as garden sheds across the bays. They come in one width and two lengths, a module of 5 m or two: a building of that
// size in a car park with a shop by it is one (those by 1443, -66 are, in Street View's pictures of October 2019 and May 2026; that
// those in the other car parks are, and look the same, is a guess). Pure; whoever draws a tile's buildings asks this before refineBuildings.
import { outsideDist } from '../../protocol/src/segment.ts';
import type { GenBuilding, GenTile } from './types.ts';

export const TROLLEYS = 'trolleys';
const WIDE = [2.1, 2.5] as const, LONG = [5, 10] as const, OFF = 0.5;
/** So far (m) from the car park's edge at most, and from a shop. */
const LOT = 1.5, BY_SHOP = 60;
const SHOP = /^(retail|supermarket|commercial)$/;

/** A tile's buildings, those that are trolley shelters of the kind TROLLEYS. One with a line in looks.ts stays what was seen. */
export function trolleySheds(buildings: readonly GenBuilding[], areas: GenTile['areas']): GenBuilding[] {
  const lots = areas.filter((a) => a.kind === 'parking'), shops = buildings.filter((b) => SHOP.test(b.kind));
  const is = ({ id, kind, colour, obb: { cx, cz, len, wid } }: GenBuilding) => id.startsWith('lm') && (kind === 'shed' || kind === 'yes') && !colour
    && wid > WIDE[0] && wid < WIDE[1] && LONG.some((l) => Math.abs(len - l) < OFF)
    && lots.some((a) => outsideDist(a.ring, cx, cz) < LOT) && shops.some((s) => outsideDist(s.footprint, cx, cz) < BY_SHOP);
  return buildings.map((b) => (is(b) ? { ...b, kind: TROLLEYS } : b));
}
