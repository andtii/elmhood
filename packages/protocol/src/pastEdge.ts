// The ground past a tile's edge, where something of the tile reaches over it: a house on the edge has its steps, its path and its
// mailbox on ground that is its neighbour's. A tile's own samples end at its edge, so the few beyond it that are asked for are listed
// as the client is built (tools/scripts/edgeWays.ts) and come with the tile. Pure; the tile worker uses it too.
import { onSplit, sampleGrid as inTile } from './gridHeight.ts';
import { sunkAt, type Sunk } from './sunk.ts';

type Grid = { step: number; n: number; origin: readonly [number, number]; heights: ArrayLike<number> };
/** Heights of samples outside the grid, by `postKey`. */
export type Past = { get(key: number): number | undefined; /** the same, but not written down as asked for (the tools' alone: loadedTiles.ts) */ peek?(key: number): number | undefined };

/** Sample (i, j) of a grid, counted on past its edges. */
export const postKey = (i: number, j: number) => (i + 512) * 2048 + j + 512;
export const postOf = (key: number): [i: number, j: number] => [Math.floor(key / 2048) - 512, (key % 2048) - 512];

/** The ground's height at (x, z) as its mesh is drawn, down in what is dug out of it (`sunk`) too; outside the grid by the samples known there, else its edge's. */
export function sampleGrid(g: Grid & { past?: Past; sunk?: readonly Sunk[] }, x: number, z: number): number {
    const down = g.sunk && sunkAt(g.sunk, x, z);
    if (down !== undefined) return down;
    const last = g.n - 1, fx = (x - g.origin[0]) / g.step, fz = (z - g.origin[1]) / g.step;
    if (!g.past || (fx >= 0 && fx <= last && fz >= 0 && fz <= last)) return inTile(g, x, z);
    const i = Math.floor(fx), j = Math.floor(fz);
    const at = (a: number, b: number) => (a >= 0 && a <= last && b >= 0 && b <= last ? g.heights[b * g.n + a] : g.past!.get(postKey(a, b))) ?? atEdge(g, a, b);
    return onSplit(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), fx - i, fz - j);
}

const clamp = (v: number, last: number) => Math.min(Math.max(v, 0), last);
/** The height of the edge's sample nearest sample (i, j) outside. */
const atEdge = (g: Grid, i: number, j: number) => g.heights[clamp(j, g.n - 1) * g.n + clamp(i, g.n - 1)]!;

/** Samples as they are sent, in runs: where a run begins, which way it goes (0: j grows, 1: i grows) and how far each lies over the edge's nearest (cm). */
export type Runs = number[][];

/** A sample no farther than this from the edge's (cm) is not worth sending. */
const LITTLE = 2;

export function packPast(g: Grid, posts: ReadonlyMap<number, number>): Runs {
    const left = new Map([...posts].map(([k, h]) => [k, Math.round((h - atEdge(g, ...postOf(k))) * 100)] as const).filter(([, d]) => Math.abs(d) > LITTLE)), out: Runs = [];
    for (const key of [...left.keys()].sort((a, b) => a - b)) {
        if (!left.has(key)) continue;
        const [i, j] = postOf(key), way = i < 0 || i >= g.n ? 0 : 1, run = [i, j, way];
        for (let k = 0; ; k++) {
            const q = way ? postKey(i + k, j) : postKey(i, j + k), d = left.get(q);
            if (d === undefined) break;
            run.push(d);
            left.delete(q);
        }
        out.push(run);
    }
    return out;
}

export function unpackPast(g: Grid, runs: Runs | undefined): Past | undefined {
    if (!runs?.length) return undefined;
    const out = new Map<number, number>();
    for (const [i, j, way, ...d] of runs) d.forEach((cm, k) => { const a = i! + (way ? k : 0), b = j! + (way ? 0 : k); out.set(postKey(a, b), atEdge(g, a, b) + cm / 100); });
    return out;
}
