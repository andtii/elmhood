// How far a point lies from a stretch, a line or a ring (world x, z). Imported by its path too (workers, the tools), so
// it stands on its own but for ring.ts. The point comes as x, z, so that asking makes nothing to throw away.
import { inRing } from './ring.ts';

type P = readonly [number, number];

/** How far (x, z) is from the stretch a–b. */
export function segDist(x: number, z: number, a: P, b: P): number {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/** The point of a–b nearest (x, z): `q`, how far along it (`t`, 0 at a, 1 at b) and how far off (`d`). */
export function nearestOnSeg(x: number, z: number, a: P, b: P): { q: [number, number]; t: number; d: number } {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    const q: [number, number] = [a[0] + t * dx, a[1] + t * dz];
    return { q, t, d: Math.hypot(x - q[0], z - q[1]) };
}

/** How far (x, z) is from the line through `pts` (from the point, when there is only one; Infinity when there is none). */
export function lineDist(pts: readonly P[], x: number, z: number): number {
    if (pts.length === 1) return Math.hypot(x - pts[0]![0], z - pts[0]![1]);
    let d = Infinity;
    for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1]!, pts[i]!));
    return d;
}

/** Is (x, z) on a road's carriageway, `width` wide along `pts`? It ends squarely at the road's ends. */
export function inCarriageway(road: { pts: readonly P[]; width: number }, x: number, z: number): boolean {
    const w = road.width / 2, last = road.pts.length - 2;
    for (let i = 0; i <= last; i++) {
        const a = road.pts[i]!, b = road.pts[i + 1]!, n = nearestOnSeg(x, z, a, b);
        if (n.d >= w) continue;
        const past = (x - n.q[0]) * (b[0] - a[0]) + (z - n.q[1]) * (b[1] - a[1]);
        if ((i === 0 && n.t <= 0 && past < -1e-6) || (i === last && n.t >= 1 && past > 1e-6)) continue;
        return true;
    }
    return false;
}

/** How far (x, z) is from the edge of `ring` (the first point not repeated), from inside or outside. */
export function edgeDist(ring: readonly P[], x: number, z: number): number {
    let d = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segDist(x, z, ring[j]!, ring[i]!));
    return d;
}

/** How far (x, z) is outside `ring`: 0 inside it. */
export const outsideDist = (ring: readonly P[], x: number, z: number): number => (inRing(ring, x, z) ? 0 : edgeDist(ring, x, z));

/** Do the stretches a–b and c–d cross? */
export function segsCross(a: P, b: P, c: P, d: P): boolean {
    const side = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
    return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** Where the stretches a–b and c–d cross, or null. */
export function segMeet(a: P, b: P, c: P, d: P): [number, number] | null {
    if (!segsCross(a, b, c, d)) return null;
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / (ux * vz - uz * vx);
    return Number.isFinite(t) ? [a[0] + ux * t, a[1] + uz * t] : null;
}

/** How far the stretches a–b and c–d are apart: 0 when they cross. */
export const segSegDist = (a: P, b: P, c: P, d: P): number =>
    (segsCross(a, b, c, d) ? 0 : Math.min(segDist(a[0], a[1], c, d), segDist(b[0], b[1], c, d), segDist(c[0], c[1], a, b), segDist(d[0], d[1], a, b)));
