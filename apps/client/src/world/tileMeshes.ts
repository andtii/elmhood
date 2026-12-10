// Turns generated tile data into three.js objects + physics trimeshes.
import { BufferGeometry, Float32BufferAttribute, Mesh, Group, type Object3D } from 'three';
import { MeshBuilder, addBuilding, createBuildingMaterial, type GenTile, type XZ } from '@elmhood/town-kit';
import { paintGround, buildGround, terrainMaterial, cutTerrainCollider } from './ground.ts';
import { buildTrees } from './nature/trees.ts';
import { placeTrees, trunkColliders } from './nature/placement.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { buildBarriers } from './nature/barriers.ts';
import type { StreetData } from './ground/streetPaint.ts';
import type { Gap } from './nature/gaps.ts';
import { buildProps } from './props/furniture.ts';
import { buildRailTile } from './rail/trackMesh.ts';

export type Trimesh = { vertices: Float32Array; indices: Uint32Array };
export type TileObjects = { root: Object3D; colliders: Trimesh[]; dispose(): void };

// procedural windows / doors / cladding from per-vertex facade data (one draw call per tile)
const buildingMaterial = createBuildingMaterial({ skyZenith: '#86aed3', skyHorizon: '#c6dbea' });

export function buildTile(t: GenTile, skipBuildings: Set<string>, gaps: Gap[] = [], streets?: StreetData): TileObjects {
    const root = new Group();
    root.name = `tile ${t.id}`;
    const colliders: Trimesh[] = [];
    const disposables: { dispose(): void }[] = [];

    // Terrain
    const g = t.terrain[0];
    const n = g.n;
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos.set([g.origin[0] + i * g.step, g.heights[k], g.origin[1] + j * g.step], k * 3);
        uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2);
    }
    const idx: number[] = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        idx.push(a, d, b, a, c, d); // diagonal a-d, wound to face +y
    }
    const tg = new BufferGeometry();
    tg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    tg.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    // roads, kerbs, pavements, paths, markings, bridges, underpasses, platforms (geometry + colliders)
    const ground = buildGround(t, streets);
    const tex = paintGround(t);
    tex.flipY = true;
    const tm = terrainMaterial(tex, ground.cuts); // trenches / underpasses cut holes in the terrain
    const terrain = new Mesh(tg, tm);
    terrain.receiveShadow = true;
    terrain.name = 'terrain';
    root.add(terrain);
    colliders.push({ vertices: pos, indices: Uint32Array.from(cutTerrainCollider(pos, idx, ground.cuts)) });
    disposables.push(tg, tm, tex);
    for (const o of ground.objects) root.add(o);
    colliders.push(...ground.colliders);
    disposables.push(...ground.disposables);

    // Generated buildings, merged into one mesh
    const mb = new MeshBuilder();
    for (const b of t.buildings) if (!skipBuildings.has(b.id)) addBuilding(mb, b, { street: nearestStreet(t, b.obb.cx, b.obb.cz) });
    if (mb.triangles) {
        const bg = mb.geometry();
        const bm = new Mesh(bg, buildingMaterial);
        bm.castShadow = bm.receiveShadow = true;
        bm.name = 'buildings';
        root.add(bm);
        colliders.push(mb.trimesh());
        disposables.push(bg);
    }

    // Trees, hedges / fences / walls, street furniture (see nature/ and props/)
    const trees = placeTrees(t);
    for (const part of [buildTrees(t, trees), buildBarriers(t, gaps), buildProps(t, streets?.signs), buildRailTile(t)]) {
        if (!part) continue;
        root.add(part.object);
        if ('collider' in part && part.collider) colliders.push(part.collider);
        disposables.push(part);
    }

    // every tree's trunk is solid: one trimesh of prisms for the whole tile (physics/trunks.ts)
    if (trees.length) colliders.push(trunkTrimesh(trunkColliders(trees)));

    return { root, colliders, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/** Closest point on a (non-tunnel) road of the tile, so the front door can face the street. */
function nearestStreet(t: GenTile, x: number, z: number): XZ | undefined {
    let best: XZ | undefined, bd = 60 * 60; // ignore roads further than 60 m
    for (const r of t.roads) {
        if (r.tunnel || r.kind === 'steps') continue;
        const p = r.pts;
        for (let i = 0; i + 1 < p.length; i++) {
            const [ax, az] = p[i], [bx, bz] = p[i + 1];
            const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
            const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
            const qx = ax + s * dx, qz = az + s * dz, d = (qx - x) ** 2 + (qz - z) ** 2;
            if (d < bd) { bd = d; best = [qx, qz]; }
        }
    }
    return best;
}
