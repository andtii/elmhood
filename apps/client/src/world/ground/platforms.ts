// Railway platforms (areas kind 'platform'): raised slabs with light edge stones.
// (Track rendering is owned by the railway code; see rails.ts for the old unused version.)
import { ShapeUtils, Vector2 } from 'three';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { segDist } from '@elmhood/protocol';
import { APRON } from '../platformThings.ts';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint, type Tint } from './builder.ts';
import { SURF } from './surf.ts';

type Grid = GenTile['terrain'][0];

const PLATFORM_H = 0.75;
const C = { platform: tint('#77787a'), edge: tint('#d9d6cc'), line: tint('#e8e8e2'), strip: tint('#c9c5b8'), wall: tint('#a19e95'), foot: tint('#68625a') };
/** How far in from a track's edge the safety line begins, how wide it is, and the ribbed strip beside it (m). */
const LINE = 0.9, LINE_W = 0.1, STRIP_W = 0.35;
/** How wide the edge stones are, and how much farther in than that a corner's stone may reach where the platform ends in a point (times as wide). */
const STONE = 0.35, POINT = 4;
/** How thick the edge stones are, seen from the track (m). */
const THICK = 0.14;

/** Where what lies `a` m in from the edge o -> p and what lies `b` m in from the edge p -> q meet: the mitre at corner p. `sgn`: 1 for a ring whose area is positive. Pure. */
export function mitre(o: XZ, p: XZ, q: XZ, a: number, b: number, sgn: number): XZ {
    const way = (s: XZ, e: XZ): XZ => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; return [(e[0] - s[0]) / l, (e[1] - s[1]) / l]; };
    const u = way(o, p), v = way(p, q), nu: XZ = [-u[1] * sgn, u[0] * sgn], nv: XZ = [-v[1] * sgn, v[0] * sgn], cross = nu[0] * nv[1] - nu[1] * nv[0];
    // (straight on: no corner to meet in)
    if (Math.abs(cross) < 0.02) return [p[0] + nv[0] * b, p[1] + nv[1] * b];
    const x = (a * nv[1] - b * nu[1]) / cross, z = (b * nu[0] - a * nv[0]) / cross, far = Math.hypot(x, z), most = Math.max(a, b) * POINT, f = far > most ? most / far : 1;
    return [p[0] + x * f, p[1] + z * f];
}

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
    const N = P.length, border = P.map((p, k) => onBorder(p, P[(k + 1) % N]));
    const along = P.map((p, k) => { const q = P[(k + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return !border[k] && !shore[k] && l >= 0.05 && Math.abs(((q[0] - p[0]) * ax + (q[1] - p[1]) * az) / l) >= 0.85; });
    /** The corner k of what lies `o` m in from its edge (the one after it, or `back`: before it): against the next tile's, the same on the next edge, or that edge's stones. */
    const corner = (k: number, o: number, back = false): XZ => {
        const e = (k + N - 1) % N, other = back ? k : e, there = border[other] ? 0 : o > STONE && !along[other] ? STONE : o;
        return mitre(P[e], P[k], P[(k + 1) % N], back ? o : there, back ? there : o, sgn);
    };
    /** Room for both strips where the platform is narrow? */
    const wide = ([x, z]: XZ, k: number) => P.every((p, i) => i === k || !along[i] || segDist(x, z, p, P[(i + 1) % N]) > LINE + LINE_W + STRIP_W - 0.02);
    for (let k = 0; k < P.length; k++) {
        const p = P[k], q = P[(k + 1) % P.length];
        if (border[k]) continue;
        const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
        if (L < 0.05) continue;
        const ox = (dz / L) * sgn, oz = (-dx / L) * sgn;
        const n = Math.max(1, Math.ceil(L / 2.5)), i0 = corner(k, STONE), i1 = corner((k + 1) % N, STONE, true), inner = (f: number): XZ => [i0[0] + (i1[0] - i0[0]) * f, i0[1] + (i1[1] - i0[1]) * f];
        for (let s = 0; s < n; s++) {
            const f0 = s / n, f1 = (s + 1) / n;
            const a0: XZ = [p[0] + dx * f0, p[1] + dz * f0], a1: XZ = [p[0] + dx * f1, p[1] + dz * f1], c0 = inner(f0), c1 = inner(f1);
            const y0 = hy[k] + (hy[(k + 1) % P.length] - hy[k]) * f0, y1 = hy[k] + (hy[(k + 1) % P.length] - hy[k]) * f1;
            // the edge stones' own side, and under it the wall: greyer, and dirty from the brakes' dust towards the ballast
            const side = (h0: number, h1: number, l0: number, l1: number, hi: Tint, lo: Tint) => {
                const at = (a: XZ, y: number, f: number, v: number, c: Tint) => b.v(a[0], y, a[1], ox, 0, oz, c, L * f, v, SURF.granite, 0.9);
                b.quadFacing(at(a0, h0, f0, 0, hi), at(a1, h1, f1, 0, hi), at(a1, l1, f1, 1, lo), at(a0, l0, f0, 1, lo), ox, oz, true);
            };
            const g0 = sampleGrid(g, a0[0], a0[1]) - 0.1, g1 = sampleGrid(g, a1[0], a1[1]) - 0.1, t0 = Math.max(g0, y0 - THICK), t1 = Math.max(g1, y1 - THICK);
            side(y0, y1, t0, t1, C.edge, C.edge);
            if (y0 - g0 > THICK || y1 - g1 > THICK) side(t0, t1, g0, g1, C.wall, C.foot);
            // edge stones on top (inset strip, slightly proud)
            const e = STONE, lift = 0.012;
            const e0 = b.v(a0[0], y0 + lift, a0[1], 0, 1, 0, C.edge, L * f0, 0, SURF.slabs, 0.8);
            const e1 = b.v(a1[0], y1 + lift, a1[1], 0, 1, 0, C.edge, L * f1, 0, SURF.slabs, 0.8);
            const e2 = b.v(c1[0], topAt(c1[0], c1[1], y1) + lift, c1[1], 0, 1, 0, C.edge, L * f1, e, SURF.slabs, 0.8);
            const e3 = b.v(c0[0], topAt(c0[0], c0[1], y0) + lift, c0[1], 0, 1, 0, C.edge, L * f0, e, SURF.slabs, 0.8);
            b.triUp(e0, e1, e2); b.triUp(e0, e2, e3);
        }
        // along a track: the white safety line, and a strip of ribbed slabs inside it that a stick finds
        if (!along[k]) continue;
        for (const [from, to, c, surf] of [[LINE, LINE + LINE_W, C.line, SURF.paint], [LINE + LINE_W, LINE + LINE_W + STRIP_W, C.strip, SURF.slabs]] as const) {
            // (in pieces: the mesh is drawn a stretch at a time, inView.ts)
            const m = Math.max(1, Math.round(L / 8)), ends = [from, to].map((o) => [corner(k, o), corner((k + 1) % N, o, true)]);
            const on = (i: number, side: 0 | 1): XZ => { const [s, e] = ends[side]!; return [s![0] + ((e![0] - s![0]) * i) / m, s![1] + ((e![1] - s![1]) * i) / m]; };
            const at = (i: number, side: 0 | 1) => { const [x, z] = on(i, side), u = (x - p[0]) * (dx / L) + (z - p[1]) * (dz / L); return b.v(x, topAt(x, z, hy[k] + ((hy[(k + 1) % N] - hy[k]) * u) / L) + 0.014, z, 0, 1, 0, c, u, side ? to : from, surf, 0.8); };
            for (let i = 0; i < m; i++) {
                if (!wide(on(i, 1), k) || !wide(on(i + 1, 1), k)) continue;
                const s0 = at(i, 0), s1 = at(i + 1, 0), s2 = at(i + 1, 1), s3 = at(i, 1); b.triUp(s0, s1, s2); b.triUp(s0, s2, s3);
            }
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

