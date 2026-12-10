// Hedges, fences, walls and guard rails from the tile's "barriers" polylines. Merged into two
// meshes per tile (leafy hedges, vertex-coloured rest) plus one box-collider trimesh.
import { Color, Group, Mesh, Vector3, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { Geo, hsl } from './geo.ts';
import { vegetationMaterial } from './materials.ts';
import { hedgeTexture } from './textures.ts';
import { hashStr, rng } from './rand.ts';
import type { Trimesh } from '../tileMeshes.ts';
import { cutLine, type Gap } from './gaps.ts';

type XZ = [number, number];
export const hedgeMat = vegetationMaterial({ map: hedgeTexture, ambient: 0.6 });
const restMat = vegetationMaterial({ ambient: 0.45 });

const NO_UV: [number, number, number, number] = [0, 0, 0, 0];

/**
 * Oriented box along a -> b with half width hw; bottom at ya0/yb0, top at ya1/yb1 (so it
 * follows the slope). Appends render faces to `g` (if given) and collision triangles to `col`.
 */
function obox(g: Geo | null, col: { v: number[]; i: number[] } | null, a: XZ, b: XZ, ya0: number, yb0: number, ya1: number, yb1: number, hw: number, c: Color = new Color(), uv: typeof NO_UV | 'world' = NO_UV, cTop?: Color) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * hw, nz = (dx / L) * hw;
    // corners: 0..3 bottom (a-, a+, b+, b-), 4..7 top
    const P: [number, number, number][] = [
        [a[0] - nx, ya0, a[1] - nz], [a[0] + nx, ya0, a[1] + nz], [b[0] + nx, yb0, b[1] + nz], [b[0] - nx, yb0, b[1] - nz],
        [a[0] - nx, ya1, a[1] - nz], [a[0] + nx, ya1, a[1] + nz], [b[0] + nx, yb1, b[1] + nz], [b[0] - nx, yb1, b[1] - nz],
    ];
    // faces as corner quads, wound counter-clockwise from outside
    const F: [number, number, number, number][] = [[4, 5, 6, 7], [0, 3, 2, 1], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]];
    if (g) {
        const [u0, v0, u1, v1] = uv === 'world' ? NO_UV : uv;
        const uvs: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        const e1 = new Vector3(), e2 = new Vector3(), n = new Vector3();
        for (const f of F) {
            const A = P[f[0]], B = P[f[1]], C = P[f[2]];
            e1.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
            e2.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]);
            n.crossVectors(e1, e2).normalize();
            const k = g.count;
            f.forEach((ci, j) => {
                const q = P[ci];
                let u = uvs[j][0], v = uvs[j][1];
                if (uv === 'world') { // world-scaled, so the repeat-wrapped texture runs on across pieces
                    if (Math.abs(n.y) > 0.5) { u = q[0] / 1.5; v = q[2] / 1.5; }
                    else { u = (q[0] * -n.z + q[2] * n.x) / 1.5; v = q[1] / 1.5; }
                }
                g.vert(q, n, u, v, cTop && ci >= 4 ? cTop : c);
            });
            g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
    }
    if (col) {
        const k = col.v.length / 3;
        for (const p of P) col.v.push(...p);
        for (const f of F) col.i.push(k + f[0], k + f[1], k + f[2], k + f[0], k + f[2], k + f[3]);
    }
}

/** Points every <= step metres along a polyline (keeps the original vertices). */
function* pieces(pts: XZ[], step: number): Generator<[XZ, XZ]> {
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.05) continue;
        const n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) {
            const t0 = k / n, t1 = (k + 1) / n;
            yield [[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]];
        }
    }
}

/** Posts evenly along a polyline, about `spacing` apart, including both ends. */
function posts(pts: XZ[], spacing: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(L / spacing));
        for (let k = i === 0 ? 0 : 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    return out;
}

export type Barrier = NonNullable<GenTile['barriers']>[0] & { /** what its colours come from (default: its id and place) */ seed?: string };

/** Adds hedges to `hedge` (hedgeMat), the rest to `rest` (plain colours), and their boxes to `col`. `step`: the hedges' pieces, metres. */
export function addBarriers(g: GenTile['terrain'][0], list: readonly Barrier[], hedge: Geo, rest: Geo, col: { v: number[]; i: number[] }, step = 0.8) {
    const H = (p: XZ) => sampleGrid(g, p[0], p[1]);
    for (const b of list) {
        const r = rng(hashStr(b.seed ?? b.id + b.pts[0].join()));
        const h = b.h;
        if (b.kind === 'hedge') {
            const hw = Math.min(0.6, 0.3 + h * 0.15);
            const base = hsl(0.22 + r() * 0.05, 0.3, 0.7 + r() * 0.12);
            // smooth, position-based wobble so neighbouring pieces meet without steps
            const wob = (p: XZ) => 0.5 * Math.sin(p[0] * 1.7 + p[1] * 0.9) + 0.5 * Math.sin(p[0] * 0.63 - p[1] * 2.1);
            for (const [a, c] of pieces(b.pts, step)) {
                const ya = H(a), yc = H(c);
                const ta = h * (1 + 0.05 * wob(a)), tc = h * (1 + 0.05 * wob(c));
                obox(hedge, null, a, c, ya - 0.2, yc - 0.2, ya + ta, yc + tc, hw, base.clone().multiplyScalar(0.6), 'world', base);
            }
            for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, hw);
        } else if (b.kind === 'fence') {
            const metal = b.material === 'metal' || /chain|metal|mesh|railing|bars/.test(b.type ?? '');
            const wood = metal ? hsl(0.55, 0.05, 0.42) : r() < 0.35 ? hsl(0.1, 0.08, 0.86) : r() < 0.5 ? hsl(0.02, 0.45, 0.32) : hsl(0.08, 0.2, 0.4);
            const ps = posts(b.pts, metal ? 2.5 : 2);
            for (const p of ps) { const y = H(p); obox(rest, null, [p[0] - 0.05, p[1]], [p[0] + 0.05, p[1]], y - 0.2, y - 0.2, y + h, y + h, 0.05, wood); }
            const rails = metal ? [0.15, 0.55, 0.97] : [0.3, 0.8];
            for (const [a, c] of pieces(b.pts, 3)) {
                const ya = H(a), yc = H(c);
                for (const f of rails) obox(rest, null, a, c, ya + h * f - 0.04, yc + h * f - 0.04, ya + h * f + 0.04, yc + h * f + 0.04, metal ? 0.015 : 0.025, wood);
                if (!metal) { // vertical pickets: a slatted band
                    obox(rest, null, a, c, ya + 0.08, yc + 0.08, ya + h * 0.9, yc + h * 0.9, 0.012, wood.clone().multiplyScalar(0.92));
                }
            }
            for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, 0.08);
        } else if (b.kind === 'guard_rail') {
            const steel = hsl(0.55, 0.06, 0.62);
            for (const p of posts(b.pts, 2)) { const y = H(p); obox(rest, null, [p[0] - 0.06, p[1]], [p[0] + 0.06, p[1]], y - 0.2, y - 0.2, y + h - 0.05, y + h - 0.05, 0.06, steel.clone().multiplyScalar(0.8)); }
            for (const [a, c] of pieces(b.pts, 3)) {
                const ya = H(a), yc = H(c);
                obox(rest, col, a, c, ya + h - 0.33, yc + h - 0.33, ya + h, yc + h, 0.05, steel);
            }
        } else { // wall, retaining_wall
            const brick = b.material === 'brick', wooden = b.material === 'wood';
            const base = brick ? hsl(0.03, 0.45, 0.4) : wooden ? hsl(0.07, 0.3, 0.38) : b.kind === 'retaining_wall' ? hsl(0.1, 0.04, 0.6) : hsl(0.08, 0.06, 0.55 + r() * 0.12);
            const hw = wooden ? 0.05 : b.kind === 'retaining_wall' ? 0.2 : 0.18;
            for (const [a, c] of pieces(b.pts, 1.6)) {
                const ya = H(a), yc = H(c);
                const k = 0.9 + r() * 0.2; // stone-to-stone variation
                obox(rest, null, a, c, ya - 0.3, yc - 0.3, ya + h, yc + h, hw, base.clone().multiplyScalar(k), NO_UV, base.clone().multiplyScalar(k * 1.08));
                if (!wooden) obox(rest, null, a, c, ya + h, yc + h, ya + h + 0.06, yc + h + 0.06, hw + 0.03, base.clone().multiplyScalar(1.12)); // coping
            }
            for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, hw);
        }
    }
}

export function buildBarriers(t: GenTile, gaps: Gap[] = []): { object: Group; collider: Trimesh | null; dispose(): void } | null {
    const list = (t.barriers ?? []).flatMap((b) => cutLine(b.pts as XZ[], gaps).map((pts) => ({ ...b, pts })));
    if (!list.length) return null;
    const hedge = new Geo(), rest = new Geo();
    const col = { v: [] as number[], i: [] as number[] };
    addBarriers(t.terrain[0], list, hedge, rest, col);

    const root = new Group();
    root.name = 'barriers';
    const geos: BufferGeometry[] = [];
    for (const [geo, mat, name] of [[hedge, hedgeMat, 'hedges'], [rest, restMat, 'fences']] as const) {
        if (!geo.count) continue;
        const bg = geo.geometry();
        const mesh = new Mesh(bg, mat);
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        geos.push(bg);
    }
    const collider = col.i.length ? { vertices: new Float32Array(col.v), indices: new Uint32Array(col.i) } : null;
    return { object: root, collider, dispose: () => geos.forEach((x) => x.dispose()) };
}
