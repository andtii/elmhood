// The tracks of the region's towns (town/areas/<key>/rail.gen.json, tools/pipeline/src/rail.ts): each
// town's file is fetched with the first of its tiles (tileIndex.ts), so a player in Älmhult never
// downloads one; the tiles in a town's box draw their tracks from it (trackMesh.ts).
import region from '../../../../../town/region.json';
import { areaKey, townOfTile, type TownBox } from '../stream/towns.ts';
import type { RailData } from './railData.ts';

const files = import.meta.glob<{ default: unknown }>('../../../../../town/areas/*/rail.gen.json');
const loaded = new Map<string, Promise<RailData | null>>();
const ready = new Map<string, RailData>();
const towns = region.towns as TownBox[];

/** The key of the town tile (tx, ty) lies in, when that town has tracks of its own ('' if none). */
export function railTownOf(tx: number, ty: number): string {
    const key = townOfTile(towns, tx, ty);
    return key && files[`../../../../../town/areas/${key}/rail.gen.json`] ? key : '';
}

/** Has the town `key` tiles with tracks of its own (a station one can stand at)? */
export const builtTown = (key: string): boolean => !!files[`../../../../../town/areas/${key}/rail.gen.json`];

/** Fetches the tracks of the town tile (tx, ty) lies in, if it has any (once per town). */
export function loadTownRail(tx: number, ty: number): Promise<RailData | null> {
    const key = railTownOf(tx, ty);
    if (!key) return Promise.resolve(null);
    let p = loaded.get(key);
    if (!p) {
        p = files[`../../../../../town/areas/${key}/rail.gen.json`]!().then((m) => {
            const d = m.default as RailData;
            ready.set(key, d);
            return d;
        }).catch(() => { loaded.delete(key); return null; });
        loaded.set(key, p);
    }
    return p;
}

/** The tracks tile (tx, ty) draws when they are loaded: its town's, or null (Älmhult's). */
export const townRailOf = (tx: number, ty: number): RailData | null => ready.get(railTownOf(tx, ty)) ?? null;

export { areaKey };
