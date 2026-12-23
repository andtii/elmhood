// The gardens' ways that go on over their tile's edge to a street in the next tile. A tile is planned by itself, so which do is
// worked out once for the whole town as the client is built (tools/scripts/edgeWays.ts): the tile a way comes from is told that it goes
// on, and the next one lays the rest of it. A garden that was seen (looks.ts) and reaches over an edge is laid out whole there, by the
// houses and streets on both sides of it, and each tile has the part that lies in it. Pure.
import { scattered } from '../nature/clearings.ts';
import { homesIn, type Again, type GenTile, type XZ } from '@elmhood/town-kit';
import type { PackedWall } from '../fieldWalls.ts';
import { fairwaysNear } from '../mown.ts';
import type { WholeStreets } from '../asLoaded.ts';
import { unpackPast, type Runs } from '../../../../../packages/protocol/src/pastEdge.ts';
import type { Garden, Strip } from './plan.ts';
import type { Beyond } from './ways.ts';
import type { Land } from '../worksLand.ts';

/** The strips of a house's (each stairwell's of a block of flats') path from its door, by the house. */
export type DoorPaths = Readonly<Record<string, readonly Strip[]>>;

/** A tile's: where its own ways leave it and go on (dm), and the rest of its neighbours', each from the edge to its street. */
export type Edges = { out: XZ[]; in: Strip[]; /** the paths from its houses' doors that come to a street only past the edge, by the house: what lies in it of them (`in` of the next has the rest) */ doors?: DoorPaths; /** the ground past the edge where something of the tile stands on it (pastEdge.ts) */ past?: Runs;
    /** what lies in it of the seen gardens that reach over an edge: its own houses' by their id, its neighbours' with none */ seen?: Garden[];
    /** of its paving strips whose house stands over the edge, by their id: point by point along the wall, 1 a garden, 0 paving, - not known */ fronts?: Record<string, string>;
    /** the neighbours' houses that stand so near its edge that its ground is their lawn (town-kit's open-ground.ts), from its north-west corner */ homes?: number[];
    /** what its own pieces of the streets that go on past the edge would get wrong of their pavements (tools/scripts/wholeStreets.ts) */ whole?: WholeStreets;
    /** its homes that would look the same as one over the edge, and which look each takes instead (tools/scripts/lookAgain.ts) */ again?: Again;
    /** what lies in it of the works' yards and on its platforms (loadedTiles.ts landOf) */ land?: Land;
    /** the stone walls and fences along its fields (fieldWalls.ts) */ walls?: PackedWall[];
    /** the young trees at its woods' edges (light/woodEdge.ts) */ edge?: number[];
    /** the made-up trees that would stand in a garden's drive or path (tools/scripts/edgeWays.ts), from its north-west corner (cm): left out */ felled?: number[] };

/** What the next tile says of the strips (villaFronts.ts `over`). */
export const frontsOf = (e: Edges | undefined) => e?.fronts && ((strip: string, i: number): boolean | undefined => ({ 1: true, 0: false } as Record<string, boolean>)[e.fronts![strip]?.[i] ?? '']);

/** The tile with the ground past its edges. */
export function withPast(t: GenTile, e: Edges | undefined): GenTile {
    const past = unpackPast(t.terrain[0], e?.past);
    return past ? { ...t, terrain: [{ ...t.terrain[0], past } as GenTile['terrain'][0], ...t.terrain.slice(1)] as GenTile['terrain'] } : t;
}

/** The tile without the trees the pipeline put where a garden has a drive or a path: as its data is loaded, so that the drawing, the trunks and the animals all have the same. */
export function withoutFelled<T extends Pick<GenTile, 'trees' | 'bounds'>>(t: T, e: Pick<Edges, 'felled'> | undefined): T {
    if (!e?.felled?.length) return t;
    const gone = new Set(Array.from({ length: e.felled.length / 2 }, (_, i) => `${e.felled![i * 2]} ${e.felled![i * 2 + 1]}`));
    return { ...t, trees: t.trees.filter(([x, z, , hint]) => !scattered(hint) || !gone.has(treeAt(t, x, z).join(' '))) };
}
/** Where a tree stands, as `felled` has it. */
export const treeAt = ({ bounds: b }: Pick<GenTile, 'bounds'>, x: number, z: number) => [Math.round((x - b.minX) * 100), Math.round((z - b.minZ) * 100)] as const;

/** The tile with what its lawns go by: its own houses and those past its edges, and fairways. */
export const withHomes = (t: GenTile, e: Edges | undefined): GenTile => ({ ...t, homes: [...homesIn(t.buildings), ...(e?.homes ?? []).map((v, i) => v + (i % 3 === 0 ? t.bounds.minX : i % 3 === 1 ? t.bounds.minZ : 0)), ...fairwaysNear(t.bounds)] });

export const outAt = ([x, z]: XZ): XZ => [Math.round(x * 10), Math.round(z * 10)];

export function goesOn(e: Edges | undefined): Beyond | undefined {
    if (!e?.out.length) return undefined;
    const at = new Set(e.out.map(String));
    return (s) => at.has(String(outAt(s.b)));
}

/** The neighbours' ways as ground of their own, by which hedges open and things give way as for the tile's own. */
export const comingIn = (e: Edges | undefined): Garden[] => (e?.in.length ? [{ id: '', plot: [], fences: [], strips: e.in, things: [] }] : []);
