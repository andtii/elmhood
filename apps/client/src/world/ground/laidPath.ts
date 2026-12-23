// A path laid by hand in a tile.tsx (a churchyard's gravel): cut at the ground's own triangles, so the grass never comes
// up through it, and mitred where it bends. What the map has is drawn by roads.ts.
import { Color } from 'three';
import type { GenTile, MeshBuilder, V3 } from '@elmhood/town-kit';
import { onTriangles, type Poly } from './cut.ts';
import { strip } from './strip.ts';

/** Lays convex rings of [x, z] on the tile's ground, `up` metres over it. */
export function layOn(tile: GenTile, m: MeshBuilder, rings: readonly (readonly (readonly [number, number])[])[], colour: Color, up = 0.03) {
    for (const ring of rings) {
        const poly: Poly = ring.map(([x, z]) => [x, 0, z]);
        onTriangles(tile.terrain[0]!, poly, (p, gx, gz) => {
            const l = Math.hypot(gx, 1, gz), n: V3 = [-gx / l, 1 / l, -gz / l], at = (q: number[]): V3 => [q[0]!, q[1]! + up, q[2]!];
            for (let i = 1; i + 1 < p.length; i++) m.tri(at(p[0]!), at(p[i]!), at(p[i + 1]!), colour, n);
        });
    }
}

/** Raked gravel, as in a churchyard or a park. */
export const GRAVEL = new Color('#a89f8f');

/** A path of gravel (or of another colour) along world points. */
export const gravelPath = (tile: GenTile, m: MeshBuilder, pts: readonly (readonly [number, number])[], w: number, colour = GRAVEL) => layOn(tile, m, strip(pts, w).map((q) => q.map((v) => [v.x, v.z] as const)), colour);
