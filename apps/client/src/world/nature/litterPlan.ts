// Where leaves lie on the ground in autumn: in small patches under the trees that shed them, each as many as its tree has dropped, by the trees' places
// alone. On a pavement or a street they lie on top of it, as the tile's worker finds. Pure, no three.js.
import type { GenTile } from '@elmhood/town-kit';
import { surfaceTops, type Surface } from '../ground/tops.ts';
import { sampleGrid } from '../terrain.ts';
import { SIZE, type TreeInst } from './placement.ts';
import { hashXZ, rng } from './rand.ts';
import { colourOf, treeNow } from './turn.ts';

/** How far (m) a patch of leaves reaches from its middle. */
export const PATCH = 1.3;
/** At most so many lie under a tree in town, where one sees them on lawns and paving, and under one of a wood. */
export const MOST = 24, WOOD = 14;
export type Litter = { x: number; z: number; yaw: number; s: number; /** its tree's colour (turn.ts TURNED) */ hue: number; /** the height it lies at, where that isn't the ground's */ y?: number };

/** How much of a tree's leaves lie there, 0..1: a few as it turns, most once it is bare; they wither through the winter and are gone when the new
 *  ones have come (`dull`: the winter's grass, sky/season.ts). */
export const lying = ({ bare, turned }: { bare: boolean; turned: number }, autumn: number, dull: number) => (autumn > 0 ? (bare ? 1 : 0.4 * turned) * (1 - 0.47 * dull) : bare ? 0.6 * dull : 0);

/** All the patches there may be under a tree, the same ones each time, and which come first: `from`, the share that must lie for it to be there. */
function under(t: TreeInst): (Litter & { from: number })[] {
    if (t.sp === 'spruce' || t.sp === 'pine') return [];
    const r = rng(hashXZ(t.x, t.z, 71)), wide = SIZE[t.sp].crown * t.s * 1.2, most = Math.min(t.wood ? WOOD : MOST, Math.max(2, Math.round((wide / PATCH) ** 2 * (t.wood ? 0.95 : 1.7)))), hue = colourOf(t.x, t.z);
    return Array.from({ length: most }, (_, k) => {
        const a = k * 2.4 + r() * 0.8, d = wide * Math.sqrt((k + 0.3 + r() * 0.5) / most), yaw = r() * 6.28, s = 0.8 + r() * 0.5;
        // (which of a tree's patches come first is by chance: not those by its trunk)
        return { x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, yaw, s, hue, from: r() / 1.05 };
    });
}

/** A patch lies on a pavement or a street only where all of it does, no higher or lower than this (m) at its rim: not half over a kerb. */
const EVEN = 0.035;
/** What litterTops says of a patch over a kerb. */
const KERB = -Infinity;
/** For each patch there may be under `trees`, in their order: the height of the street's surface it lies on, NaN on the ground, KERB where it can't lie. */
export function litterTops(trees: readonly TreeInst[], grid: GenTile['terrain'][0], surfaces: readonly (Surface | null)[]): Float32Array {
    const all = trees.flatMap(under), at = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]] as const, xs: number[] = [], zs: number[] = [];
    for (const l of all) for (const [u, v] of at) { xs.push(l.x + u * PATCH * l.s * 0.9); zs.push(l.z + v * PATCH * l.s * 0.9); }
    const tops = surfaceTops(xs, zs, grid, surfaces);
    return Float32Array.from(all, (l, i) => {
        const over = at.map((_, k) => tops[i * 5 + k]! - sampleGrid(grid, xs[i * 5 + k]!, zs[i * 5 + k]!));
        if (Math.max(...over) < 0.01) return NaN;
        return Math.max(...over) - Math.min(...over) < EVEN ? tops[i * 5]! : KERB;
    });
}

/** The patches under `trees` on a day of the season: more of them the more each tree has dropped. `tops`: litterTops of the same trees. */
export function litterOf(trees: readonly TreeInst[], { leaves, autumn, dull }: { leaves: number; autumn: number; dull: number }, tops?: ArrayLike<number>): Litter[] {
    const out: Litter[] = [];
    let i = 0;
    for (const t of trees) {
        const share = lying(treeNow(t.x, t.z, leaves, autumn), autumn, dull);
        for (const { from, ...l } of under(t)) {
            const top = tops?.[i++] ?? NaN;
            if (share <= 0 || from >= share || top === KERB) continue;
            out.push(Number.isNaN(top) ? l : { ...l, y: top });
        }
    }
    return out;
}
