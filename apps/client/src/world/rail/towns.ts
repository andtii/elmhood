// The tracks of the region's towns (town/areas/<key>/rail.gen.json, tools/pipeline/src/rail.ts): each
// town's file is fetched with the first of its tiles (tileIndex.ts), so a player in Älmhult never
// downloads one; the tiles in a town's box draw their tracks from it (trackMesh.ts).
import region from '../../../../../town/region.json';
import { areaKey, townOfTile, type TownBox } from '../stream/towns.ts';
import { rail, type RailData } from './railData.ts';
import { untilCome } from '../stream/retry.ts';
import { watched } from '../../version/watch.ts';

const files = import.meta.glob<{ default: unknown }>('../../../../../town/areas/*/rail.gen.json');
const towns = region.towns as TownBox[];

/** The key of the town tile (tx, ty) lies in, when that town has tracks of its own ('' if none). */
export function railTownOf(tx: number, ty: number): string {
    const key = townOfTile(towns, tx, ty);
    return key && files[`../../../../../town/areas/${key}/rail.gen.json`] ? key : '';
}

/** Has the town `key` tiles with tracks of its own (a station one can stand at)? */
export const builtTown = (key: string): boolean => !!files[`../../../../../town/areas/${key}/rail.gen.json`];

/** The towns' tracks on this client, by town: each fetched once, and again until it comes. A tile made meanwhile has no
 *  tracks, and is made again with them (`late`). */
export class TownRails {
    private readonly ready = new Map<string, RailData>();
    /** the first try for each town's; null when it failed (more tries follow) */
    private readonly first = new Map<string, Promise<RailData | null>>();
    /** tiles drawn without their town's tracks */
    private readonly without = new Map<string, Set<string>>();
    /** Told the id of a tile drawn without its town's tracks, once they are here (TileStreamer.tsx makes it anew). */
    late: ((id: string) => void) | null = null;

    constructor(private readonly load: (key: string) => Promise<RailData>, private readonly wait?: (ms: number) => Promise<void>) {}

    /** Fetches town `key`'s: resolves after the first try, null when that failed. */
    fetch(key: string): Promise<RailData | null> {
        let p = this.first.get(key);
        if (!p) this.first.set(key, p = new Promise((done) => {
            void untilCome(() => this.load(key), undefined, () => done(null), this.wait).then((d) => {
                this.ready.set(key, d!);
                done(d);
                const ids = this.without.get(key);
                this.without.delete(key);
                for (const id of ids ?? []) this.late?.(id);
            });
        }));
        return p;
    }
    get(key: string): RailData | null { return this.ready.get(key) ?? null; }

    /** Town `key`'s tracks for drawing tile `id`; null: not here yet, and the tile is told of when they are. */
    draw(key: string, id: string): RailData | null {
        const d = this.get(key);
        if (!d) (this.without.get(key) ?? this.without.set(key, new Set()).get(key)!).add(id);
        return d;
    }
}
export const townRails = new TownRails((key) => watched(files[`../../../../../town/areas/${key}/rail.gen.json`]!, [])().then((m) => m.default as RailData));

/** Fetches the tracks of the town tile (tx, ty) lies in, if it has any: the first try (null: none, or not here yet). */
export function loadTownRail(tx: number, ty: number): Promise<RailData | null> {
    const key = railTownOf(tx, ty);
    return key ? townRails.fetch(key) : Promise.resolve(null);
}

/** The tracks of the town tile (tx, ty) lies in, when it has its own and they are loaded; else null. */
export const townRailOf = (tx: number, ty: number): RailData | null => townRails.get(railTownOf(tx, ty));

/** The tracks tile `id` at (tx, ty) draws: its town's, Älmhult's where no other town is, or null while its town's are
 *  on their way (never Älmhult's then: they don't reach it). */
export function tracksOf(id: string, tx: number, ty: number): RailData | null {
    const key = railTownOf(tx, ty);
    return key ? townRails.draw(key, id) : rail;
}

export { areaKey };
