// A tree the map has stands where it stands, but the map's path is a line with a width we give it: where the two meet, the tree goes to
// the path's edge, on the side it is on or, where a bench or another path is there, on the other. Done as a tile's data is loaded (asLoaded.ts), so the drawing, the trunks and the animals agree.
// The trees the pipeline scattered are not moved: those in a way are left out (gardens/overEdges.ts `withoutFelled`). Pure, tested.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { lineDist, nearestOnSeg } from '../../../../../packages/protocol/src/segment.ts';
import { scattered } from './clearings.ts';

type Road = Pick<GenTile['roads'][number], 'kind' | 'width' | 'pts' | 'bridge' | 'tunnel'>;
/** So far from a path's edge the trunk's middle comes to stand (m). */
const CLEAR = 0.35;
/** And so far from a bench, a lamp or a bin (m, to its middle). */
const BY = 1.3;

/** Whether one walks along it, on a path of its own: in a walking street (`pedestrian`) trees stand as they do in life. */
export const isPath = (r: Road, drive: ReadonlySet<string>) => !drive.has(r.kind) && r.kind !== 'pedestrian' && !r.bridge && !r.tunnel;

/** The trees, those of the map's own in a path moved to its edge; one with no room on either side stays where it was. The same list when none does. */
export function offPaths(trees: GenTile['trees'], roads: readonly Road[], drive: ReadonlySet<string>, things: readonly { p: XZ }[] = []): GenTile['trees'] {
    const paths = roads.filter((r) => isPath(r, drive)), into = (x: number, z: number) => paths.find((r) => lineDist(r.pts, x, z) < r.width / 2);
    let moved = false;
    const out = trees.map((t): GenTile['trees'][number] => {
        const [x, z, ...rest] = t, path = scattered(t[3]) ? undefined : into(x, z);
        if (!path) return t;
        let near: XZ = path.pts[0]!, a = near, b = path.pts[1]!, d = Infinity;
        for (let i = 1; i < path.pts.length; i++) { const p = path.pts[i - 1]!, q = path.pts[i]!, n = nearestOnSeg(x, z, p, q); if (n.d < d) { d = n.d; near = n.q; a = p; b = q; } }
        // across the path, to the side it is on
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, s = ((x - near[0]) * nx + (z - near[1]) * nz < 0 ? -1 : 1) * (path.width / 2 + CLEAR);
        const to = [s, -s].map((d): XZ => [near[0] + nx * d, near[1] + nz * d]).find((q) => !into(...q) && !things.some(({ p }) => Math.hypot(p[0] - q[0], p[1] - q[1]) < BY));
        if (!to) return t;
        moved = true;
        return [to[0], to[1], ...rest] as GenTile['trees'][number];
    });
    return moved ? out : trees;
}
