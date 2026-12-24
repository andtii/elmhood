// Where leaves lie on the ground in autumn: in small patches under the trees that shed them, each as many as its tree has dropped, by the trees' places
// alone. On a pavement or a street they lie on top of it, as the tile's worker finds. Pure, no three.js.
import type { GenTile } from '@elmhood/town-kit';
import { halfThick } from '../../../../../packages/protocol/src/barriersOff.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import type { Kerb } from '../ground/roads.ts';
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
    const r = rng(hashXZ(t.x, t.z, 71)), wide = SIZE[t.sp].crown * t.s * 1.2, most = Math.min(t.wood ? WOOD : MOST, Math.max(2, Math.round((wide / PATCH) ** 2 * (t.wood ? 0.95 : 1.7)))), hue = colourOf(t.x, t.z, t.sp === 'oak');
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
        const share = lying(treeNow(t, { leaves, autumn, dull }), autumn, dull);
        for (const { from, ...l } of under(t)) {
            const top = tops?.[i++] ?? NaN;
            if (share <= 0 || from >= share || top === KERB) continue;
            out.push(Number.isNaN(top) ? l : { ...l, y: top });
        }
    }
    return out;
}

/** Leaves blown together: long heaps in the lee of what stops the wind, where a leafy tree stands near. How far apart (m), how far from its foot, and how far a tree's leaves go. */
const APART = 1.15, OFF = 0.3, BLOWN = 13;
/** The wind that blew them: from the south-west. */
const LEE = [Math.SQRT1_2, -Math.SQRT1_2] as const;
export const ROW_EACH = 5;
/** The heaps along `walls` (lines, and half how thick each is; a house's go all round it), as x, z, yaw, size and the share that must have fallen; `clear` says where one may lie. */
export function windrows(walls: readonly { pts: readonly (readonly [number, number])[]; closed?: boolean; thick: number }[], trees: readonly Pick<TreeInst, 'sp' | 'x' | 'z'>[], clear: (x: number, z: number) => boolean): Float32Array {
    const out: number[] = [], shed = trees.filter((t) => t.sp !== 'spruce' && t.sp !== 'pine');
    if (!shed.length) return new Float32Array(0);
    for (const { pts, closed, thick } of walls) for (let k = closed ? 0 : 1; k < pts.length; k++) {
        const a = pts[(k + pts.length - 1) % pts.length]!, b = pts[k]!, dx = b[0] - a[0], dz = b[1] - a[1], long = Math.hypot(dx, dz);
        if (long < 1.2) continue;
        // the lee side; a wall along the wind has none
        let nx = -dz / long, nz = dx / long;
        const lee = nx * LEE[0] + nz * LEE[1];
        if (Math.abs(lee) < 0.3) continue;
        if (lee < 0) { nx = -nx; nz = -nz; }
        for (let i = 0; i < Math.floor(long / APART); i++) {
            const f = (i + 0.5) * APART / long, x = a[0] + dx * f + nx * (thick + OFF), z = a[1] + dz * f + nz * (thick + OFF), r = rng(hashXZ(x, z, 121)), near = Math.min(...shed.map((t) => Math.hypot(t.x - x, t.z - z)));
            if (near > BLOWN || r() > 1.15 - near / BLOWN || !clear(x, z)) continue;
            out.push(x, z, -Math.atan2(dz, dx) + (nx * dz - nz * dx < 0 ? 0 : Math.PI), 0.75 + r() * 0.5, r());
        }
    }
    return Float32Array.from(out);
}
/** Leaves gather in the gutter as well: how far apart (m) along a kerb, how far a heap's middle is from it, and how far from a leafy tree. */
const GUTTER = 1.35, SWEPT = 9;
export const GUTTER_EACH = 7;
/** The low strips of leaves along the streets' `kerbs`, on the street's side of them: x, z, yaw, size, the share that must have fallen, the height and the colour of the tree
 *  they came from (turn.ts TURNED); fewer the farther it is. The street lies `lift` over the ground. */
export function gutters(kerbs: readonly Kerb[], trees: readonly Pick<TreeInst, 'sp' | 'x' | 'z'>[], grid: GenTile['terrain'][0], lift: number): Float32Array {
    const out: number[] = [], shed = trees.filter((t) => t.sp !== 'spruce' && t.sp !== 'pine');
    for (const { a, b, n, along } of kerbs) {
        const dx = b[0] - a[0], dz = b[1] - a[1], long = Math.hypot(dx, dz), by = shed.filter((t) => segDist(t.x, t.z, a, b) < SWEPT + 1);
        if (by.length) for (let s = Math.ceil(along / GUTTER) * GUTTER; s < along + long; s += GUTTER) {
            const f = (s - along) / long, x = a[0] + dx * f, z = a[1] + dz * f, r = rng(hashXZ(x, z, 137)), far = (t: { x: number; z: number }) => Math.hypot(t.x - x, t.z - z), tree = by.reduce((p, q) => (far(q) < far(p) ? q : p));
            if (far(tree) > SWEPT || r() > 1.35 - far(tree) / SWEPT) continue;
            out.push(x, z, Math.atan2(-n[0], -n[1]), 0.85 + r() * 0.3, r(), sampleGrid(grid, x, z) + lift, colourOf(tree.x, tree.z, tree.sp === 'oak'));
        }
    }
    return Float32Array.from(out);
}
type Line = { kind: string; h: number; pts: readonly (readonly [number, number])[] };
/** The heaps in a tile: by its houses and along its hedges and walls, on the bare ground, off paths and drives. */
export function windrowsOf(t: { buildings: readonly { footprint: [number, number][] }[]; barriers?: readonly Line[] }, gardens: readonly { fences: readonly Line[]; strips: readonly { a: readonly [number, number]; b: readonly [number, number]; w: number }[] }[], trees: readonly TreeInst[], grid: GenTile['terrain'][0], surfaces: readonly (Surface | null)[]): Float32Array {
    const shuts = (b: Line) => b.kind === 'hedge' || b.kind === 'wall', strips = gardens.flatMap((g) => g.strips);
    const walls = [...t.buildings.map((b) => ({ pts: b.footprint, closed: true, thick: 0 })), ...[...(t.barriers ?? []), ...gardens.flatMap((g) => g.fences)].filter(shuts).map((b) => ({ pts: b.pts, thick: halfThick(b) }))];
    const all = windrows(walls, trees, (x, z) => !strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + 0.7) && !t.buildings.some((b) => inRing(b.footprint, x, z)));
    const n = all.length / ROW_EACH, at = (k: number) => Array.from({ length: n }, (_, i) => all[i * ROW_EACH + k]!), xs = at(0), zs = at(1), tops = surfaceTops(xs, zs, grid, surfaces);
    return Float32Array.from(xs.flatMap((x, i) => (tops[i]! - sampleGrid(grid, x, zs[i]!) > 0.01 ? [] : [...all.subarray(i * ROW_EACH, (i + 1) * ROW_EACH)])));
}
/** How much of them is there: more as the trees have shed, and most of it all winter; gone when the grass is green again. */
export const blown = ({ leaves, autumn, dull }: { leaves: number; autumn: number; dull: number }) => (autumn > 0 ? (1 - leaves) : leaves > 0 ? 0 : 0.75 * dull + 0.1);
