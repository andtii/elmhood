// Where each tree of a tile stands and how big it is: species, size, yaw and tint, derived
// deterministically from the position and the pipeline's hint (species mix). Pure (no three.js),
// shared by the drawing (trees.ts) and the trunk colliders (trunkColliders below), so both
// always agree on every tree.
import type { GenTile } from '@elmhood/town-kit';
import { outsideDist } from '../../../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../terrain.ts';
import { hashXZ, rng } from './rand.ts';

export type Species = NonNullable<GenTile['trees'][number][4]>['sp'];
export const SPECIES: Species[] = ['linden', 'maple', 'birch', 'spruce', 'pine', 'oak'];

// species mix per hint: [linden, maple, birch, spruce, pine] weights
const MIX: Record<string, number[]> = {
    f: [0.05, 0.05, 0.2, 0.45, 0.25],   // Småland mixed forest: mostly spruce and pine, birch
    fn: [0, 0, 0.05, 0.55, 0.4],
    fb: [0.25, 0.3, 0.45, 0, 0],
    fk: [0.52, 0.36, 0.06, 0.06, 0],    // a beech wood (discgolf/course/courses.ts): the two broad ones, the nearest there is to beech
    t: [0.45, 0.3, 0.2, 0.03, 0.02],    // mapped town trees: linden / maple avenues, birches
    tb: [0.5, 0.3, 0.2, 0, 0],
    tn: [0, 0, 0, 0.6, 0.4],
    g: [0.3, 0.2, 0.3, 0.12, 0.08],     // gardens
    p: [0.4, 0.3, 0.25, 0.05, 0],       // parks
    o: [0.6, 0.4, 0, 0, 0],             // fruit trees (world/gardens)
    y: [0.14, 0.12, 0.52, 0.22, 0],     // young ones at a wood's edge: birches, some spruces, and bushes (the lindens and maples, low and wide)
    b: [0, 0, 1, 0, 0], s: [0, 0, 0, 1, 0], n: [0, 0, 0, 0, 1],   // a birch, a spruce, a pine as seen (world/gardens/seen.ts)
};

/** How many of a hint's lindens are oaks (a guess, by the place alone): in woods, parks and gardens, none of the map's own trees, which stand in avenues.
 *  They are picked out of the lindens, so every other tree is what and where it was. */
const OAKS: Record<string, number> = { f: 0.6, fb: 0.5, g: 0.35, p: 0.45, y: 0.4 };
/** Its boughs reach 6 m, those of the largest 15 % farther: none so near a wall (m from its foot, at scale 1), and by flats so much farther off, for their balconies. */
const ROOM = 7, BALCONY = 1.5;

// tint ranges per species (sRGB HSL), multiplied with texture / vertex colours
const TINT: Record<Species, { h: [number, number]; s: [number, number]; l: [number, number] }> = {
    linden: { h: [0.19, 0.25], s: [0.3, 0.5], l: [0.6, 0.76] },
    maple: { h: [0.21, 0.28], s: [0.28, 0.48], l: [0.56, 0.72] },
    birch: { h: [0.16, 0.22], s: [0.35, 0.55], l: [0.66, 0.8] },
    spruce: { h: [0.3, 0.4], s: [0.1, 0.3], l: [0.75, 0.95] },
    pine: { h: [0.2, 0.3], s: [0.1, 0.3], l: [0.78, 0.95] },
    oak: { h: [0.2, 0.25], s: [0.3, 0.46], l: [0.5, 0.62] },
};

/** A young tree at a wood's edge (light/woodEdge.ts): no bird sits in it, and it is neither one of the wood nor one of the town. */
export const isYoung = (hint: string | undefined) => hint === 'y';

/** One placed tree. `y` is the model origin (0.1 m into the ground); `s` / `sy` scale the
 *  reference model horizontally / vertically; `hsl` is the crown tint. */
export type TreeInst = { sp: Species; x: number; y: number; z: number; yaw: number; s: number; sy: number; hsl: [number, number, number]; /** one of a wood */ wood?: boolean };

/** Whether a house stands within `far` m, or flats a balcony farther. */
const byHouse = (t: GenTile, x: number, z: number, far: number) => (t.buildings ?? []).some(({ obb, footprint, levels }) => { const room = far + (levels > 2 ? BALCONY : 0); return Math.hypot(obb.cx - x, obb.cz - z) < room + (obb.len + obb.wid) / 2 && outsideDist(footprint, x, z) < room; });

export type MeasuredTree = readonly [x: number, z: number, high: number, crown: number, sp: Species];

/** Add a real row per tree after clearing. Wildlife and gardens index these rows in placement order. */
export function withMeasuredTrees(t: GenTile, trees?: readonly MeasuredTree[]): GenTile {
    if (!trees?.length) return t;
    const rows = trees.map(([x, z, high, crown, sp]): GenTile['trees'][number] =>
        [x, z, high / SIZE[sp].high, sp === 'spruce' || sp === 'pine' ? 'tn' : 'tb', { high, crown, sp }]);
    return { ...t, trees: [...t.trees, ...rows] };
}

export function placeTrees(t: GenTile): TreeInst[] {
    const g = t.terrain[0];
    const out: TreeInst[] = [];
    for (const [x, z, sc, hint = 'g', measured] of t.trees) {
        if (measured) {
            out.push(measuredTree(t, x, z, measured.high, measured.crown, measured.sp));
            continue;
        }
        const r = rng(hashXZ(x, z, 1));
        const w = MIX[hint] ?? MIX.g;
        let u = r() * w.reduce((a, b) => a + b, 0), k = 0;
        while (k < w.length - 1 && u >= w[k]) u -= w[k++];
        const sp = SPECIES[k] === 'linden' && rng(hashXZ(x, z, 61))() < (OAKS[hint] ?? 0) && !byHouse(t, x, z, ROOM * sc) ? 'oak' : SPECIES[k];
        const tint = TINT[sp];
        const lerp = (a: [number, number]) => a[0] + (a[1] - a[0]) * r();
        // forest trees: taller, from the pipeline's scale; town trees: as mapped
        const forest = hint[0] === 'f';
        const s = sc * (forest ? 1.05 : 1) * (0.85 + r() * 0.3);
        const yaw = r() * Math.PI * 2;
        const sy = s * (0.9 + r() * 0.2) * (hint === 'y' && k < 2 ? 0.6 : 1);
        const hsl: [number, number, number] = [lerp(tint.h), lerp(tint.s), lerp(tint.l)];
        out.push({ sp, x, y: sampleGrid(g, x, z) - 0.1, z, yaw, s, sy, hsl, ...(forest && { wood: true }) });
    }
    return out;
}

/** The models at scale 1: how high their tops are and how far out their crowns go (species.ts). */
export const SIZE: Record<Species, { high: number; crown: number }> = {
    linden: { high: 11.8, crown: 3.9 }, maple: { high: 10.4, crown: 4.6 }, birch: { high: 13.4, crown: 2.6 },
    spruce: { high: 17, crown: 3.8 }, pine: { high: 17, crown: 3.9 }, oak: { high: 10.6, crown: 5.6 },
};

/** A tree that was measured: `high` metres over the ground, its crown `crown` metres out. Its yaw and tint come from its place. */
export function measuredTree(t: GenTile, x: number, z: number, high: number, crown: number, sp: Species): TreeInst {
    const r = rng(hashXZ(x, z, 1)), { h, s, l } = TINT[sp], S = SIZE[sp], of = (a: [number, number]) => a[0] + (a[1] - a[0]) * r();
    return { sp, x, y: sampleGrid(t.terrain[0], x, z) - 0.1, z, yaw: r() * Math.PI * 2, s: crown / S.crown, sy: high / S.high, hsl: [of(h), of(s), of(l)] };
}

/** Solid part of each species at reference size (scale 1): radius and height of the collider,
 *  measured on the models in species.ts. Broadleaves: the trunk a little above the root flare,
 *  up to where the crown starts. Spruce: its dense lower tiers reach the ground, so the
 *  collider is the stiff inner part of the skirt (you stop in the branches, not at the bark).
 *  Pine: the bare lower trunk. */
export const TRUNK: Record<Species, { r: number; h: number }> = {
    linden: { r: 0.3, h: 3.6 },   // model trunk 0.26 m x 1.15 at the foot, crown from 3.0 m
    maple: { r: 0.32, h: 3.0 },
    birch: { r: 0.19, h: 4.5 },   // white trunk is bare to 7.5 m; 4.5 m is above any jump
    spruce: { r: 0.55, h: 4.0 },  // trunk 0.32 m, lowest tier from 1.7 m with 3.8 m radius
    pine: { r: 0.3, h: 4.5 },
    oak: { r: 0.46, h: 2.6 },
};
/** Thinnest and lowest trunk collider (a sapling still stops a ball, and you can't hop it). */
export const MIN_TRUNK_R = 0.1, MIN_TRUNK_H = 2.5;
/** How much of a trunk the bark's picture covers, up along it (m); it goes on again above that. */
export const BARK_M = 2;
/** The barks side by side in the picture (textures.ts barkTexture), each with a rim of itself over again: so much (of its column) at either side, that none runs
 *  into its neighbour where the picture is drawn small. */
const BARKS = ['plates', 'birch', 'ridges', 'scales', 'granite'] as const;
/** What the picture has: the trees' barks, and the granite of a wood's stones (stones.ts). */
export type Skin = typeof BARKS[number];
export type Bark = Exclude<Skin, 'granite'>;
export const BARK_COLUMNS = BARKS.length, BARK_RIM = 1 / 16;
/** From where to where (u) a bark lies in the picture, its rims left out: once round a trunk. */
export const barkU = (b: Skin): [number, number] => { const k = BARKS.indexOf(b); return [(k + BARK_RIM) / BARK_COLUMNS, (k + 1 - BARK_RIM) / BARK_COLUMNS]; };

/** Trunk colliders of a tile as flat [x, yBottom, z, radius, height] per tree (a capsule or
 *  cylinder standing on the ground from yBottom to yBottom + height). */
export function trunkColliders(trees: readonly TreeInst[]): Float32Array {
    const out = new Float32Array(trees.length * 5);
    trees.forEach((it, i) => {
        const T = TRUNK[it.sp];
        const r = Math.max(MIN_TRUNK_R, T.r * it.s);
        out.set([it.x, it.y - 0.2, it.z, r, Math.max(MIN_TRUNK_H, T.h * it.sy) + 0.2], i * 5);
    });
    return out;
}
