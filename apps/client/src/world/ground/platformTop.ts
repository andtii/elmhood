// Where a railway platform's surface is: the pipeline writes each platform's top at its ring
// corners (rail top + 0.5, tools/pipeline rail.ts), and it is drawn as triangles between them (platforms.ts); pure,
// used by the commuters and the masts, and tested.
import { ShapeUtils, Vector2 } from 'three';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { faceY } from './trianglesAt.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

/** A ring's corners the way round they are drawn, whether that is `turned` from the ring's own, and the triangles between them. */
export function slabOf(ring: readonly XZ[]): { P: XZ[]; turned: boolean; tris: number[][] } {
    const pts = ring.map(([x, z]) => new Vector2(x, z)), turned = ShapeUtils.isClockWise(pts);
    if (turned) pts.reverse();
    return { P: pts.map((v) => [v.x, v.y] as XZ), turned, tris: ShapeUtils.triangulateShape(pts, []) };
}
/** How high a slab with its corners at the heights `hy` is drawn at a place: by its triangles, which don't go straight across from edge to edge; null outside them. */
export function slabTop({ P, tris }: { P: readonly XZ[]; tris: readonly number[][] }, hy: readonly number[], x: number, z: number): number | null {
    for (const [i, j, k] of tris) {
        const a = P[i!]!, b = P[j!]!, c = P[k!]!;
        const y = faceY(x, z, a[0], hy[i!]!, a[1], b[0], hy[j!]!, b[1], c[0], hy[k!]!, c[1], 1e-3);
        if (y != null) return y;
    }
    return null;
}

type Slab = ReturnType<typeof slabOf> & { hy: number[] };
const slabs = new WeakMap<object, Slab>();

/** The platform surface height at (x, z) in tile t, as it is drawn, or null outside its platforms / for tiles without tops. */
export function platformTopIn(t: GenTile, x: number, z: number): number | null {
    for (const a of t.areas) {
        if (a.kind !== 'platform' || !a.top || a.top.length !== a.ring.length || !inRing(a.ring, x, z)) continue;
        let s = slabs.get(a);
        if (!s) { const o = slabOf(a.ring as XZ[]); slabs.set(a, s = { ...o, hy: o.turned ? [...a.top].reverse() : a.top }); }
        return slabTop(s, s.hy, x, z);
    }
    return null;
}
