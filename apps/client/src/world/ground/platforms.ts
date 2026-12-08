// Railway platforms (areas kind 'platform'): raised slabs with light edge stones.
// (Track rendering is owned by the railway code; see rails.ts for the old unused version.)
import { ShapeUtils, Vector2 } from 'three';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { SURF } from './materials.ts';

type Grid = GenTile['terrain'][0];

const PLATFORM_H = 0.75;
const C = { platform: tint('#77787a'), edge: tint('#d9d6cc') };

export function buildPlatforms(t: GenTile, b: SurfaceBuilder) {
    const g = t.terrain[0];
    for (const a of t.areas) if (a.kind === 'platform') platform(t, g, a.ring, b);
}

function platform(t: GenTile, g: Grid, ring: XZ[], b: SurfaceBuilder) {
    if (ring.length < 3) return;
    const pts = ring.map(([x, z]) => new Vector2(x, z));
    if (ShapeUtils.isClockWise(pts)) pts.reverse();
    const P = pts.map((v) => [v.x, v.y] as XZ);
    const tris = ShapeUtils.triangulateShape(pts, []);
    const hy = P.map(([x, z]) => sampleGrid(g, x, z) + PLATFORM_H);
    const ids = P.map(([x, z], k) => b.v(x, hy[k], z, 0, 1, 0, C.platform, x, z, SURF.asphalt, 0.9));
    for (const [a, c, d] of tris) b.triUp(ids[a], ids[c], ids[d], true);
    const { minX, maxX, minZ, maxZ } = t.bounds;
    const onBorder = (p: XZ, q: XZ) => (Math.abs(p[0] - q[0]) < 0.01 && (Math.abs(p[0] - minX) < 0.01 || Math.abs(p[0] - maxX) < 0.01))
        || (Math.abs(p[1] - q[1]) < 0.01 && (Math.abs(p[1] - minZ) < 0.01 || Math.abs(p[1] - maxZ) < 0.01));
    // signed area > 0 => counter-clockwise in (x, z); outward normal of edge p->q is (dz, -dx) then
    let area = 0;
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sgn = area > 0 ? 1 : -1;
    for (let k = 0; k < P.length; k++) {
        const p = P[k], q = P[(k + 1) % P.length];
        if (onBorder(p, q)) continue;
        const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
        if (L < 0.05) continue;
        const ox = (dz / L) * sgn, oz = (-dx / L) * sgn;
        const n = Math.max(1, Math.ceil(L / 2.5));
        for (let s = 0; s < n; s++) {
            const f0 = s / n, f1 = (s + 1) / n;
            const a0: XZ = [p[0] + dx * f0, p[1] + dz * f0], a1: XZ = [p[0] + dx * f1, p[1] + dz * f1];
            const y0 = hy[k] + (hy[(k + 1) % P.length] - hy[k]) * f0, y1 = hy[k] + (hy[(k + 1) % P.length] - hy[k]) * f1;
            // wall
            const w0 = b.v(a0[0], y0, a0[1], ox, 0, oz, C.edge, L * f0, 0, SURF.granite, 0.9);
            const w1 = b.v(a1[0], y1, a1[1], ox, 0, oz, C.edge, L * f1, 0, SURF.granite, 0.9);
            const w2 = b.v(a1[0], sampleGrid(g, a1[0], a1[1]) - 0.1, a1[1], ox, 0, oz, C.edge, L * f1, 1, SURF.granite, 0.9);
            const w3 = b.v(a0[0], sampleGrid(g, a0[0], a0[1]) - 0.1, a0[1], ox, 0, oz, C.edge, L * f0, 1, SURF.granite, 0.9);
            b.quadFacing(w0, w1, w2, w3, ox, oz, true);
            // edge stones on top (inset strip, slightly proud)
            const e = 0.35, lift = 0.012;
            const e0 = b.v(a0[0], y0 + lift, a0[1], 0, 1, 0, C.edge, L * f0, 0, SURF.slabs, 0.8);
            const e1 = b.v(a1[0], y1 + lift, a1[1], 0, 1, 0, C.edge, L * f1, 0, SURF.slabs, 0.8);
            const e2 = b.v(a1[0] - ox * e, y1 + lift, a1[1] - oz * e, 0, 1, 0, C.edge, L * f1, e, SURF.slabs, 0.8);
            const e3 = b.v(a0[0] - ox * e, y0 + lift, a0[1] - oz * e, 0, 1, 0, C.edge, L * f0, e, SURF.slabs, 0.8);
            b.triUp(e0, e1, e2); b.triUp(e0, e2, e3);
        }
    }
}

