// One convex polygon of one colour laid flat on a tile's ground: cut where the ground folds, so the ground never comes up through it. What
// is mended in the streets (layMends.ts) and the courts to play on (pitches.ts) lie so.
import type { SurfaceBuilder, Tint } from './builder.ts';
import { onTriangles, type Poly, type Samples } from './cut.ts';

/** `lift`: so far over the ground (m); `type`: what it is of (surf.ts SURF); `edge`: how far in from the rim a place is (none: no rim). */
export function layPoly(b: SurfaceBuilder, g: Samples, poly: Poly, lift: number, c: Tint, type: number, rough: number, edge: (x: number, z: number) => number = () => 99) {
    onTriangles(g, poly, (piece, gx, gz) => {
        const n = Math.hypot(gx, 1, gz), v = piece.map(([x, y, z]) => b.v(x!, y! + lift, z!, -gx / n, 1 / n, -gz / n, c, x!, z!, type, rough, edge(x!, z!)));
        for (let i = 1; i + 1 < v.length; i++) b.triUp(v[0]!, v[i]!, v[i + 1]!);
    });
}
