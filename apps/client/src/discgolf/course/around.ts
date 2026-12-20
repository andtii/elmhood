// What a course's map board and its signs draw round the holes: the paths, streets, houses, gardens
// and water of the tiles they show, as far as those have been loaded (they are, where one stands to
// read them; a tile that comes later has the board drawn again). Pure.
import type { GenTile } from '@elmhood/town-kit';
import type { XZ } from './courses.ts';

export type Around = { paths: XZ[][]; streets: { pts: XZ[]; width: number }[]; houses: XZ[][]; homes: XZ[][]; water: XZ[][]; tiles: Set<string> };
export const nothingAround = (): Around => ({ paths: [], streets: [], houses: [], homes: [], water: [], tiles: new Set() });

const FOOT = new Set(['path', 'footway', 'cycleway', 'bridleway', 'steps', 'track', 'pedestrian']);

/** Adds a tile's once; false when it is there already. */
export function addAround(a: Around, t: GenTile): boolean {
    if (a.tiles.has(t.id)) return false;
    a.tiles.add(t.id);
    for (const r of t.roads) {
        if (FOOT.has(r.kind)) a.paths.push(r.pts as XZ[]);
        else a.streets.push({ pts: r.pts as XZ[], width: r.width });
    }
    for (const b of t.buildings) a.houses.push(b.footprint as XZ[]);
    for (const r of t.areas) {
        if (r.kind === 'residential') a.homes.push(r.ring as XZ[]);
        if (r.kind === 'water') a.water.push(r.ring as XZ[]);
    }
    return true;
}
