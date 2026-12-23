// Which of the map's grass is mown: parks, gardens, greens, playing fields and golf courses stay lawn where the open ground beyond the
// houses is field (packages/town-kit/src/open-ground.ts). The tiles only say `grass` of all of it, but by the map's own number, so a list
// of those is enough and no tile is built anew. Pure.
import type { OsmArea, Tags } from './osm.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';

const LEISURE = /^(park|garden|golf_course|dog_park|disc_golf_course)$/, LANDUSE = /^(village_green|recreation_ground|flowerbed)$/;
/** What kind of mown ground it is, or null. */
export const mownKind = (t: Tags): string | null => (LEISURE.test(t.leisure ?? '') ? t.leisure! : LANDUSE.test(t.landuse ?? '') ? t.landuse! : null);

export type MownFile = { note: string; sources: string[]; /** the map's number -> what it is */ ids: Record<string, string>; /** mown ground where no tile is, for the light ground: its outline in whole metres */ beyond: { id: string; kind: string; ring: number[] }[]; /** the disc golf courses' fairways: circles along them, x, z and half how wide, one after the other */ fairways: number[] };

/** The list, from the map's areas. `tiled`: the numbers the tiles' grass has; `isTile`: whether a tile lies there. */
export function mownList(areas: readonly OsmArea[], tiled: ReadonlySet<string>, isTile: (x: number, z: number) => boolean, inside: (x: number, z: number) => boolean): Pick<MownFile, 'ids' | 'beyond'> {
  const ids: MownFile['ids'] = {}, beyond: MownFile['beyond'] = [];
  for (const a of [...areas].sort((p, q) => (p.id < q.id ? -1 : 1))) {
    const kind = mownKind(a.tags);
    if (!kind) continue;
    // (the tiles call a part of a relation `r1.2`)
    const id = a.id.replace(/[.:].*$/, '');
    if (tiled.has(id)) ids[id] = kind;
    const xs = a.outer.map((p) => p[0]), zs = a.outer.map((p) => p[1]);
    let out = false;
    for (let x = Math.min(...xs) + 5; x < Math.max(...xs) && !out; x += 10) for (let z = Math.min(...zs) + 5; z < Math.max(...zs); z += 10) if (inRing(a.outer, x, z) && !isTile(x, z) && inside(x, z)) { out = true; break; }
    if (out) beyond.push({ id, kind, ring: a.outer.flatMap(([x, z]) => [Math.round(x), Math.round(z)]) });
  }
  return { ids, beyond };
}

type Spot = { x: number; z: number };
/** A course's fairways, from the holes of its board (games.json): a circle every 8 m or so from the tee by its bends to the basket. */
export const fairwaysOf = (holes: readonly { tee: Spot; basket: Spot; via?: readonly Spot[] }[]): number[] => holes.flatMap(({ tee, via = [], basket }) => {
  const line = [tee, ...via, basket];
  return line.slice(1).flatMap((q, i) => {
    const p = line[i]!, n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 8));
    return Array.from({ length: n + 1 }, (_, k) => [Math.round(p.x + ((q.x - p.x) * k) / n), Math.round(p.z + ((q.z - p.z) * k) / n), 10]).flat();
  });
});
