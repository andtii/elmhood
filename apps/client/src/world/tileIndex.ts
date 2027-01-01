// Discovers town content by file convention - no hand-edited registry, so agents adding
// tiles or buildings never touch a shared file.
import { parseTileId, tileBounds, tileId } from '@elmhood/protocol';
import type { GenTile, HouseLooks } from '@elmhood/town-kit';
import { gapsInBays } from './lotWays.ts';
import { withYardBays } from './worksLand.ts';
import { asLoaded, housesOf } from './asLoaded.ts';
import type { Component, DetailModule } from './detail.ts';
import type { Landmark } from './landmark.ts';
import { frontsOf, withHomes, withPast, withoutFelled, type Edges } from './gardens/overEdges.ts';
import type { StreetData } from './ground/streetPaint.ts';
import { loadPlaces, loadPlacesOfTile } from '../places/store.ts';
import { withMeasuredTrees } from './nature/placement.ts';
import { clearTrees, type Clearing } from './nature/clearings.ts';
import { PITCH_CLEARINGS } from './pitches.ts';
import { OPENED } from './nature/opened.ts';
import { PLAY_CLEARINGS, playBenches } from './playgrounds.ts';
import { withPathLamps } from './props/pathLamps.ts';
import { withBenches, type TileBench } from './props/tileBenches.ts';
import { loadTownRail } from './rail/towns.ts';
import { withLakes } from './water/townWater.ts';
import { fromMiddle, townOfTile } from './stream/towns.ts';
import { TileLists } from './tileLists.ts';
import { withEdge } from './light/woodEdge.ts';
import { siteCell } from './light/sites.ts';
import { SITES } from './light/siteData.ts';
import home from 'virtual:tiles';
import towns from 'virtual:tiles-towns';
import region from '../../../../town/region.json';
import { beechWood, COURSE_CLEARINGS, courseBenches, courseTrees } from '../discgolf/course/courses.ts';
import { BEND_CLEARINGS, MTB_CLEARINGS } from '../mtb/trails.ts';
import { LIFT_CLEARINGS } from '../paradis/lift.ts';
import { PARK_CLEARINGS } from '../wildlife/park.ts';
import { PORTAL_CLEARINGS } from '../paradis/portal.ts';
import { FLYG_CLEARINGS } from '../flyg/portal.ts';
import { BMX_CLEARINGS } from '../bmx/portal.ts';
import { watched } from '../version/watch.ts';
const details = import.meta.glob<DetailModule>('../../../../town/tiles/*/buildings/*/building.tsx');
const tileLayers = import.meta.glob<{ default: Component }>('../../../../town/tiles/*/tile.tsx');
const landmarkFiles = import.meta.glob<{ landmark: Landmark }>('../../../../town/tiles/*/landmark.ts');
const clearingFiles = import.meta.glob<Clearing[]>('../../../../town/tiles/*/clearings.ts', { import: 'clearings', eager: true });
const benchFiles = import.meta.glob<TileBench[]>('../../../../town/tiles/*/benches.ts', { import: 'benches', eager: true });
const lookFiles = import.meta.glob<HouseLooks>('../../../../town/tiles/*/looks.ts', { import: 'looks' });

const idOf = (path: string, re: RegExp) => path.match(re)?.[1] ?? '';

/** tile id -> where its scattered trees must not stand (town/tiles/<id>/clearings.ts) */
export const clearingsByTile = new Map<string, Clearing[]>();
for (const [p, cs] of Object.entries(clearingFiles)) clearingsByTile.set(idOf(p, /tiles\/([^/]+)\/clearings\.ts$/), cs);
/** tile id -> the benches it puts up itself (town/tiles/<id>/benches.ts, props/tileBenches.ts) */
export const benchesByTile = new Map<string, TileBench[]>();
for (const [p, bs] of Object.entries(benchFiles)) benchesByTile.set(idOf(p, /tiles\/([^/]+)\/benches\.ts$/), bs);
/** tile id -> how its ordinary houses look (town/tiles/<id>/looks.ts, town-kit's tile-looks.ts), fetched with the tile */
export const lookLoaders = new Map<string, () => Promise<HouseLooks>>();
for (const [p, load] of Object.entries(lookFiles)) lookLoaders.set(idOf(p, /tiles\/([^/]+)\/looks\.ts$/), watched(load));

/** The clearings of what isn't one tile's that reach into tile (tx, ty): the disc golf courses'
 *  (discgolf/course/courses.ts), the MTB trails', Paradisbacken's lift's and portal's, the playgrounds' and pitches'. */
function madeClearings(tx: number, ty: number): Clearing[] {
    const b = tileBounds(tx, ty);
    return [...COURSE_CLEARINGS, ...MTB_CLEARINGS, ...BEND_CLEARINGS, ...LIFT_CLEARINGS, ...PORTAL_CLEARINGS, ...FLYG_CLEARINGS, ...BMX_CLEARINGS, ...PARK_CLEARINGS, ...PLAY_CLEARINGS, ...PITCH_CLEARINGS, ...OPENED].filter((c) => c.pts.some(([x, z]) => x > b.minX - c.r && x < b.maxX + c.r && z > b.minZ - c.r && z < b.maxZ + c.r));
}

/** All the clearings of tile (tx, ty): its own, and those. */
export const clearingsOf = (tx: number, ty: number): Clearing[] => [...clearingsByTile.get(tileId(tx, ty)) ?? [], ...madeClearings(tx, ty)];

/** What is painted on a tile's streets (tools/pipeline/src/streets.ts), loaded with the tile. */
export const streetData = new Map<string, StreetData>();

/** The gardens' ways that go on over a tile's edge (gardens/overEdges.ts), by tile: there with the first tile. */
export let edgeWays: Record<string, Edges> = {};
const loadEdgeWays = watched(() => import('virtual:edge-ways'));

/** Which tiles there are: Älmhult's from the start, a town of the region's once its list has come
 *  (tileLists.ts). */
const lists = new TileLists<GenTile, StreetData>(home, towns, (id) => {
    const { tx, ty } = parseTileId(id);
    return townOfTile(region.towns, tx, ty);
});

/** Whether tile `id` is there: true, false, or undefined while the list of its town's tiles is on
 *  its way (asking fetches it). Whoever needs the tile waits for an answer. */
export const hasTile = (id: string): boolean | undefined => lists.has(id);

/** Which sides of tile (tx, ty) meet another town tile (one not known yet counts as one: water/townLakes.ts). */
const sidesOf = (tx: number, ty: number) => {
    const there = (x: number, y: number) => hasTile(tileId(x, y)) !== false;
    return { n: there(tx, ty + 1), s: there(tx, ty - 1), w: there(tx - 1, ty), e: there(tx + 1, ty) };
};

/** A tile asked for before the world is there to make it (`loadAhead`): the next loadTile of it has that. */
let early: { id: string; tile: Promise<GenTile> } | null = null;

/** Fetch tile `id`'s data now: the one the player starts on, while the physics engine is still on its way. */
export function loadAhead(id: string): void {
    const tile = loadTile(id);
    tile?.catch(() => {});   // (whoever takes it hears of it)
    early = tile ? { id, tile } : null;
}

/** A tile's data, with its clearings already applied (nature/clearings.ts), its own benches among its props (props/tileBenches.ts), its hedges and fences off the streets (protocol barriersOff.ts), and its houses of
 *  different heights, its sheds and its terraces (town-kit's house-look.ts); undefined for a tile
 *  that isn't listed (yet: hasTile). */
export function loadTile(id: string): Promise<GenTile> | undefined {
    if (early?.id === id) { const { tile } = early; early = null; return tile; }
    const files = lists.files.get(id);
    if (!files) return undefined;
    const [load, streets] = files;
    return (async () => {
        const { tx, ty } = parseTileId(id);
        // a town of the region's tile draws its town's tracks (rail/towns.ts) and has its town's places
        // (places/store.ts): both fetched with its first tile
        const [t, s, looks, , ...inTown] = await Promise.all([watched(load)(), streets && watched(streets)(), lookLoaders.get(id)?.(), loadEdgeWays().then((m) => { edgeWays = m.default; }, () => {}), loadPlaces().catch(() => []), loadPlacesOfTile(tx, ty).catch(() => []), loadTownRail(tx, ty)]);
        // its lakes: the ground under its water and at the banks (water/townWater.ts), before anything reads it
        const hand = detailLoaders.get(id), wet = await withLakes(t, tx, ty, hand ? new Set(hand.keys()) : undefined, sidesOf(tx, ty));
        // the ground past its edges comes first too: a house that reaches over one is laid by what is there
        // a house with a shop or another place in it stays one house (town-kit's split-rows.ts), and looks like what it holds (large-buildings.ts)
        const taken = housesOf([...inTown[0], ...inTown[1]]);
        const town = townOfTile(region.towns, tx, ty), tile = asLoaded(withPast(wet, edgeWays[id]), town, { looks, streets: s ?? undefined, hand: (b) => !!hand?.has(b), taken, middle: fromMiddle(region.towns, tx, ty), village: !!town, whole: edgeWays[id]?.whole, again: edgeWays[id]?.again, land: edgeWays[id]?.land, fronts: frontsOf(edgeWays[id]) });
        if (s) streetData.set(id, withYardBays(gapsInBays(s, tile), tile));
        const ready = withBenches(withPathLamps(beechWood(clearTrees(withEdge(withHomes(withoutFelled(tile, edgeWays[id]), edgeWays[id]), edgeWays[id]?.edge), clearingsOf(tx, ty)))), [...benchesByTile.get(id) ?? [], ...playBenches(id), ...courseBenches(id)]);
        return withMeasuredTrees(ready, courseTrees.get(id));
    })();
}

/** tile id -> building id -> lazy detail component */
export const detailLoaders = new Map<string, Map<string, () => Promise<DetailModule>>>();
for (const [p, load0] of Object.entries(details)) {
    const load = watched(load0);
    const m = p.match(/tiles\/([^/]+)\/buildings\/([^/]+)\/building\.tsx$/);
    if (!m) continue;
    if (!detailLoaders.has(m[1])) detailLoaders.set(m[1], new Map());
    detailLoaders.get(m[1])!.set(m[2], load);
}

export const tileLayerLoaders = new Map<string, () => Promise<{ default: Component }>>();
for (const [p, load] of Object.entries(tileLayers)) tileLayerLoaders.set(idOf(p, /tiles\/([^/]+)\/tile\.tsx$/), watched(load));

/** tile id -> what there is in it that is seen from all over town (landmark.ts) */
export const landmarkLoaders = new Map<string, () => Promise<{ landmark: Landmark }>>();
for (const [p, load] of Object.entries(landmarkFiles)) landmarkLoaders.set(idOf(p, /tiles\/([^/]+)\/landmark\.ts$/), watched(load));
// a site's (light/sites.ts) by the cell its `where` lies in: there is no tile there (light/sites.test.ts checks no two share one)
const siteLandmarkFiles = import.meta.glob<{ landmark: Landmark }>('../../../../town/sites/*/landmark.ts');
for (const [p, load] of Object.entries(siteLandmarkFiles)) {
    const s = SITES.get(/sites\/([^/]+)\/landmark\.ts$/.exec(p)![1]!);
    if (s) { const c = siteCell(s); landmarkLoaders.set(tileId(c.tx, c.ty), watched(load)); }
}

/** How far (x, z) is from a tile's edge (m): 0 in it. */
export function distToTile(id: string, x: number, z: number) {
    const { tx, ty } = parseTileId(id);
    const b = tileBounds(tx, ty);
    const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    return Math.hypot(dx, dz);
}

/** Loaded tile data, kept outside signals (big arrays must not be deep-proxied). */
export const tileData = new Map<string, GenTile>();
/** Counts every tile shown or dropped (the mid and far layers hide what tiles draw). */
export const tileVersion = { n: 0 };
