// Railway platforms (areas kind 'platform'): raised slabs with light edge stones.
// (Track rendering is owned by the railway code; see rails.ts for the old unused version.)
import { ShapeUtils, Vector2 } from 'three';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { APRON } from '../platformThings.ts';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { SURF } from './surf.ts';

type Grid = GenTile['terrain'][0];

const PLATFORM_H = 0.75;
const C = { platform: tint('#77787a'), edge: tint('#d9d6cc'), line: tint('#e8e8e2'), strip: tint('#c9c5b8') };
/** How far in from a track's edge the safety line begins, how wide it is, and the ribbed strip beside it (m). */
const LINE = 0.9, LINE_W = 0.1, STRIP_W = 0.35;

export function buildPlatforms(t: GenTile, b: SurfaceBuilder) {
    const g = t.terrain[0];
    for (const a of t.areas) if (a.kind === 'platform') { platform(t, g, a.ring, b, a.top, a.land); if (a.top && a.land) apron(g, a.ring, a.top, a.land, b); }
}

function platform(t: GenTile, g: Grid, ring: XZ[], b: SurfaceBuilder, top?: number[], land?: boolean[]) {
    if (ring.length < 3) return;
    const pts = ring.map(([x, z]) => new Vector2(x, z));
    // the pipeline's platform top per corner (rail top + 0.5); older tiles: the bed + PLATFORM_H
    const tops = top && top.length === ring.length ? top.slice() : null;
    // (turned round, the stretch that began in a corner ends in it)
    let shore = ring.map((_, k) => !!land?.[k]);
    if (ShapeUtils.isClockWise(pts)) { pts.reverse(); tops?.reverse(); shore = shore.map((_, k) => shore[(2 * ring.length - 2 - k) % ring.length]!); }
    const P = pts.map((v) => [v.x, v.y] as XZ);
    const tris = ShapeUtils.triangulateShape(pts, []);
    const hy = P.map(([x, z], k) => tops ? tops[k] : sampleGrid(g, x, z) + PLATFORM_H);
    const ids = P.map(([x, z], k) => b.v(x, hy[k], z, 0, 1, 0, C.platform, x, z, SURF.asphalt, 0.9));
    for (const [a, c, d] of tris) b.triUp(ids[a], ids[c], ids[d], true);
    const { minX, maxX, minZ, maxZ } = t.bounds;
    const onBorder = (p: XZ, q: XZ) => (Math.abs(p[0] - q[0]) < 0.01 && (Math.abs(p[0] - minX) < 0.01 || Math.abs(p[0] - maxX) < 0.01))
        || (Math.abs(p[1] - q[1]) < 0.01 && (Math.abs(p[1] - minZ) < 0.01 || Math.abs(p[1] - maxZ) < 0.01));
    // signed area > 0 => counter-clockwise in (x, z); outward normal of edge p->q is (dz, -dx) then
    let area = 0;
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sgn = area > 0 ? 1 : -1;
    /** How high the top is drawn at a place: by its triangles, which don't go straight across from edge to edge. */
    const topAt = (x: number, z: number, near: number) => {
        for (const [i, j, k] of tris) {
            const [a, c, d] = [P[i], P[j], P[k]], det = (c[1] - d[1]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[1] - d[1]);
            if (Math.abs(det) < 1e-7) continue;
            const u = ((c[1] - d[1]) * (x - d[0]) + (d[0] - c[0]) * (z - d[1])) / det, w = ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (z - d[1])) / det;
            if (u > -1e-3 && w > -1e-3 && u + w < 1.001) return u * hy[i] + w * hy[j] + (1 - u - w) * hy[k];
        }
        return near;
    };
    // the way it runs: what is painted along its edges isn't across its ends
    let far = 0, ax = 1, az = 0;
    for (const p of P) for (const q of P) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > far) { far = d; ax = (q[0] - p[0]) / d; az = (q[1] - p[1]) / d; } }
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
        // along a track: the white safety line, and a strip of ribbed slabs inside it that a stick finds
        if (shore[k] || Math.abs((dx * ax + dz * az) / L) < 0.85) continue;
        for (const [from, to, c, surf] of [[LINE, LINE + LINE_W, C.line, SURF.paint], [LINE + LINE_W, LINE + LINE_W + STRIP_W, C.strip, SURF.slabs]] as const) {
            // (in pieces: the mesh is drawn a stretch at a time, inView.ts)
            const m = Math.max(1, Math.round(L / 8)), at = (i: number, o: number) => { const x = p[0] + (dx * i) / m - ox * o, z = p[1] + (dz * i) / m - oz * o; return b.v(x, topAt(x, z, hy[k] + ((hy[(k + 1) % P.length] - hy[k]) * i) / m) + 0.014, z, 0, 1, 0, c, (L * i) / m, o, surf, 0.8); };
            for (let i = 0; i < m; i++) { const s0 = at(i, from), s1 = at(i + 1, from), s2 = at(i + 1, to), s3 = at(i, to); b.triUp(s0, s1, s2); b.triUp(s0, s2, s3); }
        }
    }
}


/** The town side of a side platform: a level strip at the platform top, APRON m out from the edge,
 *  over the ground (graded level with the top by the pipeline, but the 5 m terrain grid dips
 *  between the platform's bed and that level right at the edge). Walkable (solid). */
function apron(g: Grid, ring: XZ[], top: number[], land: boolean[], b: SurfaceBuilder) {
    let area = 0;
    for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sgn = area > 0 ? 1 : -1;
    for (let k = 0; k < ring.length; k++) {
        if (!land[k] || top.length !== ring.length) continue;
        const k1 = (k + 1) % ring.length, p = ring[k], q = ring[k1];
        const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
        if (L < 0.5) continue;
        const ox = (dz / L) * sgn, oz = (-dx / L) * sgn;
        const n = Math.max(1, Math.ceil(L / 2.5));
        for (let s = 0; s < n; s++) {
            const f0 = s / n, f1 = (s + 1) / n;
            const a0: XZ = [p[0] + dx * f0, p[1] + dz * f0], a1: XZ = [p[0] + dx * f1, p[1] + dz * f1];
            const y0 = top[k] + (top[k1] - top[k]) * f0 + 0.01, y1 = top[k] + (top[k1] - top[k]) * f1 + 0.01;
            const o0: XZ = [a0[0] + ox * APRON, a0[1] + oz * APRON], o1: XZ = [a1[0] + ox * APRON, a1[1] + oz * APRON];
            const yo0 = Math.max(y0, sampleGrid(g, o0[0], o0[1]) + 0.01), yo1 = Math.max(y1, sampleGrid(g, o1[0], o1[1]) + 0.01);
            const i0 = b.v(a0[0], y0, a0[1], 0, 1, 0, C.platform, a0[0], a0[1], SURF.asphalt, 0.9);
            const i1 = b.v(a1[0], y1, a1[1], 0, 1, 0, C.platform, a1[0], a1[1], SURF.asphalt, 0.9);
            const i2 = b.v(o1[0], yo1, o1[1], 0, 1, 0, C.platform, o1[0], o1[1], SURF.asphalt, 0.9);
            const i3 = b.v(o0[0], yo0, o0[1], 0, 1, 0, C.platform, o0[0], o0[1], SURF.asphalt, 0.9);
            b.triUp(i0, i1, i2, true); b.triUp(i0, i2, i3, true);
        }
    }
}

