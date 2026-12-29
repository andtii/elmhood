// A tile as the game has it: its data (tile.gen.json) with what was seen of its houses, streets and paths. The page does it as a
// tile loads (tileIndex.ts), and whatever looks at the town without a page (tools/scripts: the audit, the mid blocks, the ways over
// the tiles' edges) does the same. Its lakes, clearings and benches come beside it. Pure.
import { isMown, stripsIn } from './mown.ts';
import { barriersOff } from '../../../../packages/protocol/src/barriersOff.ts';
import { pathsOn } from '../../../../packages/protocol/src/pathsOn.ts';
import { pavementsOf, type Line } from '../../../../packages/protocol/src/pavements.ts';
import { villaFronts } from '../../../../packages/protocol/src/villaFronts.ts';
import { applyLooks, floorsUp, gardenBuildings, isBeside, largeBuildings, isVilla, kindByPlaces, openingsFit, outBuildings, refineBuildings, roomsFit, splitRows, trolleySheds, type Again, type GenBuilding, type GenTile, type HouseLooks, type XZ } from '../../../../packages/town-kit/src/index.ts';
import { outsideDist } from '../../../../packages/protocol/src/segment.ts';
import type { fromMiddle } from './stream/towns.ts';
import { lotWays, type LotStreets } from './lotWays.ts';
import { withLand, type Land } from './worksLand.ts';
import { DRIVE } from './ground/carriageway.ts';
import { footTunnels } from './ground/footTunnels.ts';
import { offPaths } from './nature/offPaths.ts';

/** By street: is it on built-up land (frontage.ts), and its whole line (pavements.ts); of a tile, where its own piece of the street says other. */
export type WholeStreets = Readonly<Record<string, { built?: boolean; line?: Line }>>;

/** Has a building a place in it, and what kind of house do they make it (a preschool's, a shop's)? */
export type Taken = { has(id: string): boolean; get?(id: string): string | undefined };
/** The buildings `places` are in. */
export function housesOf(places: readonly { b?: string; kind: string }[]): Taken {
    const by = new Map<string, string[]>();
    for (const { b, kind } of places) if (b) { const l = by.get(b); if (l) l.push(kind); else by.set(b, [kind]); }
    return new Map([...by].map(([id, kinds]) => [id, kindByPlaces(kinds) ?? '']));
}

export type Known = {
    /** what was seen of its houses (town/tiles/<id>/looks.ts) */
    looks?: HouseLooks;
    /** is this one drawn by hand? */
    hand: (id: string) => boolean;
    /** the buildings with a shop or another place in them: each stays one house (town-kit's split-rows.ts), and what it is by them, where they say (`housesOf`) */
    taken: Taken;
    /** how far it lies from its town's middle (stream/towns.ts fromMiddle) */
    middle: ReturnType<typeof fromMiddle>;
    /** in one of the region's towns, not in Älmhult */
    village: boolean;
    /** what of its streets the ways in to its car parks go by (streets.gen.json) */
    streets?: LotStreets;
    /** its homes that would look the same as one over its edge, and which look each takes instead (gardens/overEdges.ts `Edges`) */
    again?: Again;
    /** what lies in it of the yards round the works nobody has made by hand (worksLand.ts) */
    land?: Land;
    /** what its own pieces of its streets would get wrong of their pavements (gardens/overEdges.ts `Edges`) */
    whole?: WholeStreets;
    /** what a paving strip has before it where its house stands over the tile's edge (gardens/overEdges.ts `frontsOf`) */
    fronts?: (strip: string, i: number, p: XZ) => boolean | undefined;
};

/** So near a garage a tree's trunk doesn't stand (m). */
const TRUNK = 0.8;

const homesOf = (t: GenTile, k: Known) => { const all = gardenBuildings(t.buildings, k.looks, t.terrain[0]!); return splitRows(floorsUp(applyLooks(all.list, all.looks, t.terrain[0]), t.terrain[0]!, k.hand), (b) => k.hand(b) || k.taken.has(b)); };
const refined = (homes: GenBuilding[], t: GenTile, k: Known) => refineBuildings(largeBuildings(outBuildings(trolleySheds(homes, t.areas), t.areas, (id) => k.hand(id) || !!k.looks?.[id] || isBeside(id), k.village), t.areas, (id) => k.hand(id) || !!k.looks?.[id.split('~')[0]!], (id) => k.taken.get?.(id) || undefined), k.hand, k.middle, k.again);

/** Is it a home with a garden before it, not paving? */
export const hasFront = (b: GenBuilding, k: Pick<Known, 'hand' | 'taken'>) => isVilla(b) && !k.hand(b.id) && !k.taken.has(b.id);

/** Its buildings alone. */
export const buildingsAsLoaded = (t: GenTile, k: Known): GenBuilding[] => refined(homesOf(t, k), t, k);

/** All of it; `town`: the key of the region's town it is in ('' for Älmhult). */
export function asLoaded(t: GenTile, town: string, k: Known): GenTile {
    if (k.whole) t = { ...t, roads: t.roads.map((r) => (k.whole![r.edge] ? { ...r, ...k.whole![r.edge] } : r)) };
    const roads = footTunnels(t.roads);
    if (roads !== t.roads) t = { ...t, roads };
    // its streets' pavements as they are, before the hedges stand off them, and no paving before the villas
    const seen = villaFronts(pavementsOf(town, { ...t, buildings: homesOf(t, k) }, DRIVE), (b) => hasFront(b, k), k.fronts);
    // its paths led on to the doors and streets they stop short of, before the hedges open for them
    const tile = { ...seen, roads: pathsOn(seen, DRIVE) };
    // a way in to the car parks the map has shut in (lotWays.ts), before the gardens and all else that keeps off asphalt
    const done: GenTile = { ...tile, ...(tile.barriers ? { barriers: barriersOff(tile, DRIVE) } : {}), buildings: roomsFit(openingsFit(refined(tile.buildings, tile, k), t.terrain[0]), t.terrain[0], tile.roads) };
    // (no tree stands in a garage the map lacks)
    const more = done.buildings.filter((b) => isBeside(b.id)), trees = more.length ? done.trees.filter(([x, z]) => !more.some((b) => Math.abs(b.obb.cx - x) < 20 && Math.abs(b.obb.cz - z) < 20 && outsideDist(b.footprint, x, z) < TRUNK)) : done.trees;
    // (nor one of the map's in a path) and the works' yards on what is left (worksLand.ts)
    const all = withLand(lotWays({ ...done, trees: offPaths(trees, done.roads, DRIVE, done.props) }, DRIVE, k.streets), k.land);
    return { ...all, areas: [...all.areas.map((a) => (a.kind === 'grass' && isMown(a.id) ? { ...a, mown: true as const } : a)), ...stripsIn(all.bounds)] };
}
