// The railway's bridges in OpenStreetMap against those the game knows (packages/protocol/src/railBridges.ts): a track
// on a bridge that has no line there would lie on a dam across whatever passes under it, so the build stops. Pure.
import { RAIL_BRIDGES } from '@elmhood/protocol';
import type { XZ } from './osm.ts';

/** The ways of tracks on a bridge, with a point `inside` (the kommun), that railBridges.ts lacks. */
export function unknownRailBridges(ways: { id: string; tags: Record<string, string>; pts: XZ[] }[], inside: (x: number, z: number) => boolean): string[] {
  const known = new Set(RAIL_BRIDGES.flatMap((b) => b.ways));
  return ways.filter((w) => w.tags.railway === 'rail' && w.tags.bridge && w.tags.bridge !== 'no' && !known.has(w.id) && w.pts.some((p) => inside(p[0], p[1]))).map((w) => w.id);
}

/** Stops a build whose map has such a bridge. */
export function checkRailBridges(ways: Parameters<typeof unknownRailBridges>[0], inside: Parameters<typeof unknownRailBridges>[1]) {
  const lacking = unknownRailBridges(ways, inside);
  if (lacking.length) throw new Error(`railway bridges without a line in packages/protocol/src/railBridges.ts: ${lacking.join(', ')}`);
}
