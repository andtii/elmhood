// Turns generated tile data into three.js objects + physics trimeshes.
import { BufferGeometry, Float32BufferAttribute, Mesh, Group, type Object3D } from 'three';
import { MeshBuilder, addBuilding, createBuildingMaterial, type GenTile } from '@elmhood/town-kit';
import { paintGround, buildGround, terrainMaterial, cutTerrainCollider } from './ground.ts';
import { buildTrees } from './nature/trees.ts';
import { placeTrees, trunkColliders } from './nature/placement.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { buildBarriers } from './nature/barriers.ts';
import type { StreetData } from './ground/streetPaint.ts';
import type { Gap } from './nature/gaps.ts';
import { siteOf } from './site.ts';
import { clearBays, standingIn } from './standing.ts';
import { planGardens } from './gardens/plan.ts';
import { buildGardens, withGardens } from './gardens/gardens.ts';
import { sampleGrid } from './terrain.ts';
import { places } from '../places/store.ts';
import { buildProps } from './props/furniture.ts';
import { buildRailTile } from './rail/trackMesh.ts';

/** ?gardens=off: the town without its gardens, for comparing. */
const GARDENS_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('gardens') === 'off';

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
    const site = siteOf(t, streets ? standingIn(streets) : []);
    const gardens = GARDENS_OFF ? [] : planGardens(t, (id) => skipBuildings.has(id), site);
    // a garage with a car parked before it (parking/) has that one
    if (streets) clearBays(gardens, streets);
    // roads, kerbs, pavements, paths, markings, bridges, underpasses, platforms (geometry + colliders)
    const ground = buildGround(t, streets, gardens.flatMap((q) => q.strips));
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
    const mb = new MeshBuilder(), solid = new MeshBuilder();
    const groundAt = (x: number, z: number) => sampleGrid(g, x, z);
    for (const b of t.buildings) if (!skipBuildings.has(b.id)) {
        const { cx, cz } = b.obb, around = site.near(cx, cz, 45);
        const opts = { street: site.street(cx, cz), taken: (x: number, z: number) => around.taken(x, z, b.id) };
        // a shop's own front stands at its door (places/Shops.tsx): no porch there
        addBuilding(mb, b, { ...opts, details: { solid, site: { taken: opts.taken, groundAt }, bare: places.list.some((p) => p.b === b.id) } });
        addBuilding(solid, b, opts); // what you bump into: the house itself, and its porch
    }
    if (mb.triangles) {
        const bg = mb.geometry();
        const bm = new Mesh(bg, buildingMaterial);
        bm.castShadow = bm.receiveShadow = true;
        bm.name = 'buildings';
        root.add(bm);
        colliders.push(solid.trimesh());
        disposables.push(bg);
    }

    // Trees, hedges / fences / walls, street furniture (see nature/ and props/)
    const trees = placeTrees(withGardens(t, gardens));
    for (const part of [buildTrees(t, trees), buildBarriers(t, gaps), buildProps(t, streets?.signs, streets?.things), buildRailTile(t), buildGardens(t, gardens)]) {
        if (!part) continue;
        root.add(part.object);
        if ('collider' in part && part.collider) colliders.push(part.collider);
        disposables.push(part);
    }

    // every tree's trunk is solid: one trimesh of prisms for the whole tile (physics/trunks.ts)
    if (trees.length) colliders.push(trunkTrimesh(trunkColliders(trees)));

    return { root, colliders, dispose: () => disposables.forEach((d) => d.dispose()) };
}
