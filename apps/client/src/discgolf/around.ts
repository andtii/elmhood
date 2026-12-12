// What a disc meets besides the colliders (flight.ts `Around`): the trees' crowns and open water,
// from the loaded tiles' own data (tileData), so every client that flies a throw asks the same
// questions and gets the same answers. A crown is the shape its tree is drawn with, roughly: a
// spruce a cone from its lowest branches to its top, a broad-leaved tree or a pine an ellipsoid.
// How often 0.5 m of flight through it meets a branch: a spruce or a pine CONIFER, a broad-leaved
// tree from BARE (bare, in winter) to LEAFY (in full leaf), by the season (sky/season.ts) on the
// town's date (environment), which is the same for everyone.
import { TILE_SIZE, tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { tileData } from '../world/tileIndex.ts';
import { placeTrees, type Species, type TreeInst } from '../world/nature/placement.ts';
import { environment } from '../sky/environment.ts';
import { seasonOf } from '../sky/season.ts';
import type { Around } from './flight.ts';

export const CONIFER = 0.35, LEAFY = 0.25, BARE = 0.1;

/** A crown at reference size (scale 1): centre height, radius, half height (an ellipsoid); a spruce
 *  is a cone from `low` up to `top` with radius `r` at its foot. */
type Shape = { y: number; r: number; h: number; cone?: { low: number; top: number } };
const SHAPES: Record<Species, Shape> = {
    linden: { y: 7.0, r: 3.6, h: 4.0 },
    maple: { y: 6.4, r: 4.2, h: 3.5 },
    birch: { y: 9.0, r: 2.4, h: 4.2 },
    spruce: { y: 9, r: 2.8, h: 7.5, cone: { low: 1.7, top: 16.5 } },
    pine: { y: 14.5, r: 2.6, h: 2.2 },
};

/** A tree's crown in the world. */
export type Crown = { x: number; z: number; y0: number; y1: number; r: number; cy: number; hh: number; cone: boolean; conifer: boolean };

export function crownOf(t: TreeInst): Crown {
    const s = SHAPES[t.sp], conifer = t.sp === 'spruce' || t.sp === 'pine';
    if (s.cone) return { x: t.x, z: t.z, y0: t.y + s.cone.low * t.sy, y1: t.y + s.cone.top * t.sy, r: s.r * t.s, cy: 0, hh: 0, cone: true, conifer };
    const cy = t.y + s.y * t.sy, hh = s.h * t.sy;
    return { x: t.x, z: t.z, y0: cy - hh, y1: cy + hh, r: s.r * t.s, cy, hh, cone: false, conifer };
}

/** Whether (x, y, z) is inside crown `c`. */
export function inside(c: Crown, x: number, y: number, z: number): boolean {
    if (y < c.y0 || y > c.y1) return false;
    const d2 = (x - c.x) ** 2 + (z - c.z) ** 2;
    if (c.cone) {
        const r = c.r * (1 - (y - c.y0) / (c.y1 - c.y0));
        return d2 <= r * r;
    }
    const dy = (y - c.cy) / c.hh;
    return d2 <= c.r * c.r * (1 - dy * dy);
}

/** The chance a step in crown `c` meets a branch, with `leaves` 0 bare .. 1 full. */
export const crownChance = (c: Crown, leaves: number) => (c.conifer ? CONIFER : BARE + (LEAFY - BARE) * leaves);

/** A tile's crowns in 8 m cells, for quick lookups. */
const CELL = 8;
type Index = Map<number, Crown[]>;
const key = (cx: number, cz: number) => cx * 100003 + cz;
const indexes = new WeakMap<GenTile, Index>();

function indexOf(t: GenTile): Index {
    let ix = indexes.get(t);
    if (ix) return ix;
    ix = new Map();
    for (const tree of placeTrees(t)) {
        const c = crownOf(tree);
        // a crown sits in every cell its circle touches
        for (let cx = Math.floor((c.x - c.r) / CELL); cx <= Math.floor((c.x + c.r) / CELL); cx++) {
            for (let cz = Math.floor((c.z - c.r) / CELL); cz <= Math.floor((c.z + c.r) / CELL); cz++) {
                const k = key(cx, cz);
                const list = ix.get(k);
                if (list) list.push(c); else ix.set(k, [c]);
            }
        }
    }
    indexes.set(t, ix);
    return ix;
}

const tileAt = (x: number, z: number) => tileData.get(tileId(Math.floor(x / TILE_SIZE), Math.floor(-z / TILE_SIZE)));

/** Whether (x, z) lies in a ring with holes (even-odd). */
function inRing(ring: readonly (readonly number[])[], x: number, z: number): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i]!, [xj, zj] = ring[j]!;
        if ((zi! > z) !== (zj! > z) && x < ((xj! - xi!) * (z - zi!)) / (zj! - zi!) + xi!) inside = !inside;
    }
    return inside;
}

/** The world as a disc in the town meets it. */
export const around: Around = {
    crown(x, y, z) {
        const t = tileAt(x, z);
        const list = t ? indexOf(t).get(key(Math.floor(x / CELL), Math.floor(z / CELL))) : undefined;
        if (!list) return 0;
        const leaves = seasonOf(environment.date).leaves;
        let best = 0;
        for (const c of list) if (inside(c, x, y, z)) best = Math.max(best, crownChance(c, leaves));
        return best;
    },
    water(x, z) {
        const t = tileAt(x, z);
        if (!t) return false;
        for (const a of t.areas) {
            if (a.kind !== 'water' || !inRing(a.ring, x, z)) continue;
            if (!(a.holes ?? []).some((h) => inRing(h, x, z))) return true;
        }
        return false;
    },
};
