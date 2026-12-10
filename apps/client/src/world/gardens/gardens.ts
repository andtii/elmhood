// Draws a tile's gardens (plan.ts). The paths and drives join the tile's paving and the fruit trees
// its trees; the hedges are one mesh per tile and everything else another, drawn only near the camera.
import { Group, LOD, Mesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { addBarriers, hedgeMat, type Barrier } from '../nature/barriers.ts';
import { propMaterial } from '../nature/materials.ts';
import { Geo } from '../nature/geo.ts';
import { sampleGrid } from '../terrain.ts';
import type { Trimesh } from '../tileMeshes.ts';
import type { Garden } from './plan.ts';
import { SOLID, thingModel } from './models.ts';
import { driveway, gardenCars, type Stall } from '../../parking/parked.ts';

/** Camera distance from the tile's centre beyond which its gardens are not drawn. */
const FAR = 260;

const mat = propMaterial(0.45);

/** The tile with its gardens' fruit trees among its own. */
export function withGardens(t: GenTile, gardens: Garden[]): GenTile {
    if (!gardens.length) return t;
    return {
        ...t,
        trees: [...t.trees, ...gardens.flatMap((g) => g.things.filter((x) => x.kind === 'tree').map((x): [number, number, number, string] => [x.x, x.z, x.s, 'o']))],
    };
}

export function buildGardens(t: GenTile, gardens: Garden[]): { object: LOD; collider: Trimesh | null; dispose(): void } | null {
    const g = new Geo(), hedge = new Geo(), v: number[] = [], idx: number[] = [], cars: Stall[] = [];
    const grid = t.terrain[0];
    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const fences = gardens.flatMap((q) => q.fences.map((f): Barrier => ({ id: q.id, seed: q.id, kind: f.kind, h: f.h, pts: f.pts })));
    addBarriers(grid, fences, hedge, g, { v, i: idx }, 1.6);
    for (const q of [hedge, g]) for (let i = 0; i < q.pos.length; i += 3) { q.pos[i] -= cx; q.pos[i + 2] -= cz; }
    for (const garden of gardens) for (const it of garden.things) {
        if (it.kind === 'tree') continue;
        const y = sampleGrid(grid, it.x, it.z);
        if (it.kind === 'car') cars.push(driveway(it));   // (drawn with the parked cars)
        else {
            let m = thingModel(it.kind, it.v);
            if (it.s !== 1) { const s = new Geo(); s.append(m); s.pos = s.pos.map((p) => p * it.s); m = s; }
            g.append(m, [it.x - cx, y, it.z - cz], it.yaw);
        }
        const box = SOLID[it.kind];
        if (!box) continue;
        const [hw, h, hd] = box, c = Math.cos(it.yaw), s = Math.sin(it.yaw), k = v.length / 3;
        for (const yy of [y - 0.3, y + h]) for (const [a, b] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) v.push(it.x + a * c + b * s, yy, it.z - a * s + b * c);
        for (const [p, q, r, u] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) idx.push(k + p, k + q, k + r, k + p, k + r, k + u);
    }
    if (cars.length) gardenCars.set(t.id, cars);
    if (!g.count && !hedge.count && !cars.length) return null;
    const near = new Group(), geos = [g, hedge].map((q) => (q.count ? q.geometry() : null));
    geos.forEach((geo, i) => {
        if (!geo) return;
        const mesh = new Mesh(geo, i ? hedgeMat : mat);
        mesh.name = i ? 'garden hedges' : 'gardens';
        mesh.castShadow = mesh.receiveShadow = true;
        near.add(mesh);
    });
    const object = new LOD();
    object.name = 'gardens';
    object.position.set(cx, 0, cz);
    object.addLevel(near, 0);
    object.addLevel(new Group(), FAR);
    return { object, collider: idx.length ? { vertices: Float32Array.from(v), indices: Uint32Array.from(idx) } : null, dispose: () => { gardenCars.delete(t.id); geos.forEach((geo) => geo?.dispose()); } };
}
