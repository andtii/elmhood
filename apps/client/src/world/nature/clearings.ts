// Clearings a tile declares (town/tiles/<id>/clearings.ts exporting `clearings`): places where the
// pipeline's filler trees must not stand, such as a disc golf fairway cut through a wood. The
// pipeline scatters trees over forest, park and garden land at random; it knows nothing of a
// fairway, a tee or a basket that a tile adds by hand. A clearing removes only those scattered
// trees (hints f/fb/fn, g, p). Trees mapped one by one in OSM (t/tb/tn) are real and stay.
// Applied once where a tile's data is loaded (tileIndex.ts), so the drawing, the trunk colliders
// and the animals all see the same trees on every client. Pure, tested.
import type { GenTile } from '@elmhood/town-kit';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';

export type XZ = [number, number];

/** A corridor of half-width `r` along the line `pts` (world x, z); one point is a circle. */
export type Clearing = { pts: XZ[]; r: number };

/** Whether a tree of this pipeline hint was scattered (not mapped as a tree in OSM). */
export const scattered = (hint: string | undefined) => (hint ?? 'g')[0] !== 't';

/** Distance from p to the line through pts (to the point, for a single point). */
export const distToLine = (p: XZ, pts: readonly XZ[]): number => lineDist(pts, p[0], p[1]);

export const inClearing = (p: XZ, cs: readonly Clearing[]) => cs.some((c) => c.pts.length > 0 && distToLine(p, c.pts) < c.r);

/** The tile without the scattered trees that stand in its clearings: the same object when none
 *  do, otherwise a shallow copy (the loaded JSON module is shared and must not change). */
export function clearTrees<T extends Pick<GenTile, 'trees'>>(t: T, cs: readonly Clearing[]): T {
    if (!cs.length) return t;
    const trees = t.trees.filter(([x, z, , hint]) => !scattered(hint) || !inClearing([x, z], cs));
    return trees.length === t.trees.length ? t : { ...t, trees };
}
