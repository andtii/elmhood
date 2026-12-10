// Tile ground: terrain draped with a land-use canvas (times shared tiled grass / soil detail),
// plus real geometry for everything that is not plain ground: carriageways, kerbs, raised
// pavements, paths, markings, railway track and platforms (see ground/*.ts).
// Per tile: terrain + surfaces + markings = 3 draw calls.
import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, Mesh, type Object3D, type BufferGeometry } from 'three';
import { GROUND, type GenTile, type XZ } from '@elmhood/town-kit';
import { GROUND_TEXTURE } from '../config.ts';
import { SurfaceBuilder, tint } from './ground/builder.ts';
import { buildRoads, ribbon, DRIVE } from './ground/roads.ts';
import { buildPlatforms } from './ground/platforms.ts';
import { surfaceMaterial, markingMaterial, SURF, type Cut } from './ground/materials.ts';
import { buildGraded, type GradedRoad } from './ground/graded.ts';
import type { StreetData } from './ground/streetPaint.ts';
import type { Trimesh } from './tileMeshes.ts';
import type { Strip } from './gardens/plan.ts';

export { terrainMaterial } from './ground/materials.ts';

/** Land-use colours for the terrain. Roads are geometry; underneath them we only paint a
 *  slightly narrower worn verge colour so nothing green shows through at their edges. */
export function paintGround(t: GenTile): CanvasTexture {
    const S = GROUND_TEXTURE;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d')!;
    const { minX, minZ, maxX } = t.bounds;
    const k = S / (maxX - minX);
    const px = (p: XZ): [number, number] => [(p[0] - minX) * k, (p[1] - minZ) * k];

    g.fillStyle = GROUND.base;
    g.fillRect(0, 0, S, S);
    noise(g, S, t.id, 0.05);

    const path = (ring: XZ[]) => { ring.forEach((p, i) => { const [x, y] = px(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
    for (const a of t.areas) {
        g.beginPath();
        path(a.ring);
        for (const h of a.holes ?? []) path(h);
        g.fillStyle = GROUND[a.kind] ?? GROUND.base;
        g.fill('evenodd');
    }
    const line = (pts: XZ[], width: number, colour: string) => {
        g.beginPath();
        pts.forEach((p, i) => { const [x, y] = px(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.lineWidth = width * k;
        g.strokeStyle = colour;
        g.stroke();
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const r of t.rails) line(r.pts, 4.5, '#77706a'); // track bed (tracks are drawn by the railway code)
    for (const r of t.roads) {
        if (r.tunnel || (r as { h?: number[] }).h) continue;
        // worn verge / shoulder beside the road (gravelly, trodden)
        if (DRIVE.has(r.kind)) line(r.pts, r.width + 1.2, '#7d7a62');
        else line(r.pts, r.width + 0.4, '#7f7c62');
    }

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    tex.minFilter = LinearMipmapLinearFilter;
    return tex;
}

function noise(g: CanvasRenderingContext2D, S: number, seed: string, alpha: number) {
    let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < S * 6; i++) {
        g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * 0.6})`;
        const r = 2 + rnd() * 10;
        g.fillRect(rnd() * S, rnd() * S, r, r);
    }
}

export type GroundObjects = { objects: Object3D[]; colliders: Trimesh[]; disposables: { dispose(): void }[]; cuts: Cut[] };

/** Road / pavement / kerb / path / marking / bridge / underpass / platform geometry for one tile. */
const SLABS = tint('#9c978d'), GRAVEL = tint('#938b7c'), ASPHALT = tint('#5e5f61');
const PAVING = {
    path: [[SLABS, SURF.slabs], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
    drive: [[GRAVEL, SURF.gravel], [ASPHALT, SURF.asphalt], [SLABS, SURF.slabs], [GRAVEL, SURF.gravel]],
} as const;

export function buildGround(t: GenTile, streets?: StreetData, strips: readonly Strip[] = []): GroundObjects {
    const surface = new SurfaceBuilder(), marks = new SurfaceBuilder(), struct = new SurfaceBuilder();
    buildRoads(t, surface, marks, streets);
    // the gardens' paths and drives
    for (const s of strips) {
        const [c, type] = PAVING[s.kind][Math.floor(s.v * PAVING[s.kind].length)];
        ribbon(surface, t.terrain[0], [s.a, s.b], s.w, 0.025, c, type);
    }
    buildPlatforms(t, struct);
    const graded = (t.roads as GradedRoad[]).filter((r) => r.h && r.h.length === r.pts.length && r.pts.length > 1);
    const cuts = buildGraded(t, graded, struct, marks);
    const objects: Object3D[] = [], colliders: Trimesh[] = [], disposables: { dispose(): void }[] = [];
    const add = (geo: BufferGeometry | null, mat: typeof surfaceMaterial, name: string, shadow = false) => {
        if (!geo) return;
        const m = new Mesh(geo, mat);
        m.name = name;
        m.receiveShadow = true;
        m.castShadow = shadow;
        objects.push(m);
        disposables.push(geo);
    };
    add(surface.geometry(), surfaceMaterial, 'ground-surfaces');
    add(struct.geometry(), surfaceMaterial, 'ground-structures', true);
    add(marks.geometry(), markingMaterial, 'road-markings');
    for (const b of [surface, struct]) { const tm = b.trimesh(); if (tm) colliders.push(tm); }
    return { objects, colliders, disposables, cuts };
}

/** Drops terrain collider triangles that overlap a trench / underpass corridor. */
export function cutTerrainCollider(pos: Float32Array, idx: number[], cuts: Cut[]): number[] {
    if (!cuts.length) return idx;
    const out: number[] = [];
    const near = (x: number, z: number) => cuts.some((c) => {
        const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], l2 = dx * dx + dz * dz || 1;
        const s = Math.max(0, Math.min(1, ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / l2));
        return Math.hypot(x - c.a[0] - s * dx, z - c.a[1] - s * dz) < c.hw + 1.8;
    });
    for (let k = 0; k < idx.length; k += 3) {
        const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]];
        const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], cx = pos[c * 3], cz = pos[c * 3 + 2];
        const pts = [[ax, az], [bx, bz], [cx, cz], [(ax + bx + cx) / 3, (az + bz + cz) / 3], [(ax + bx) / 2, (az + bz) / 2], [(bx + cx) / 2, (bz + cz) / 2], [(ax + cx) / 2, (az + cz) / 2]];
        if (!pts.some(([x, z]) => near(x, z))) out.push(a, b, c);
    }
    return out;
}
