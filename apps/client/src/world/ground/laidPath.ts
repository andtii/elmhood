// A path laid by hand in a tile.tsx (a churchyard's gravel): cut at the ground's own triangles, so the grass never comes
// up through it, and mitred where it bends. What the map has is drawn by roads.ts.
import { Color } from 'three';
import type { GenTile, MeshBuilder, V3 } from '@elmhood/town-kit';
import { onTriangles, type Poly } from './cut.ts';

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

/** The quads of a strip `w` wide along world points, mitred at its bends (pure). */
export function strip(pts: readonly (readonly [number, number])[], w: number): [number, number][][] {
    const dir = (i: number) => { const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as const; };
    const edge = pts.map((p, i): [[number, number], [number, number]] => {
        const a = dir(Math.max(0, i - 1)), b = dir(Math.min(pts.length - 2, i)), nx = -(a[1] + b[1]), nz = a[0] + b[0], l = Math.hypot(nx, nz) || 1;
        // no longer a mitre than twice the half width, at a sharp bend
        const k = (w / 2) / Math.max(0.5, (nx * -b[1] + nz * b[0]) / l), ox = (nx / l) * k, oz = (nz / l) * k;
        return [[p[0] + ox, p[1] + oz], [p[0] - ox, p[1] - oz]];
    });
    return edge.slice(1).map((e, i) => [edge[i]![0], edge[i]![1], e[1], e[0]]);
}

/** Raked gravel, as in a churchyard or a park. */
export const GRAVEL = new Color('#a89f8f');

/** A path of gravel (or of another colour) along world points. */
export const gravelPath = (tile: GenTile, m: MeshBuilder, pts: readonly (readonly [number, number])[], w: number, colour = GRAVEL) => layOn(tile, m, strip(pts, w), colour);
