// The geometry of a tile's gardens (plan.ts): numbers in, numbers out, so it is made in the tile
// worker with the plan (tileWork.ts); gardens.ts draws it. Pure.
import type { GenTile, TrampolineMat } from '@elmhood/town-kit';
import { addBarriers, type Barrier } from '../nature/barrierGeo.ts';
import { Geo, smallNormals } from '../nature/geo.ts';
import { sampleGrid } from '../terrain.ts';
import { inParts } from '../inView.ts';
import { pack, type Packed, type Trimesh } from '../packed.ts';
import { addDeck } from './deck.ts';
import type { BushAt } from '../nature/bush.ts';
import type { Garden } from './plan.ts';
import { SOLID, TRAMPOLINE_MAT, thingModel } from './models.ts';
import { driveway, type Stall } from '../../parking/parked.ts';

/** The thujas among the hedges' triangles, after the hedges' own: where each stands (x, z), how many times as large
 *  as its model it is, and where in the index its leaves in full begin and where those for far off (two each; then where
 *  the last ones end). */
export type Bushes = { at: number[]; size: number[]; from: number[] };

/** A tile's gardens made: everything but what has leaves (`things`), the hedges and bushes, what is solid of them,
 *  the cars in their drives (drawn with the parked cars), the trampolines' mats (trampoline/ draws them); about the tile's middle (`at`). */
export type GardenGeo = { at: [number, number]; things: Packed | null; hedges: Packed | null; bushes: Bushes; /** the garden's bushes, drawn as the trees are (nature/trees.ts `buildBushes`) */ shrubs: BushAt[]; collider: Trimesh | null; cars: Stall[]; mats: TrampolineMat[] };

/** `day`: of the year, for what grows in the beds. */
export function gardenGeo(t: GenTile, gardens: Garden[], day?: number): GardenGeo | null {
    const shrubs: BushAt[] = [], g = new Geo(), hedge = new Geo(), bushes: Bushes = { at: [], size: [], from: [] }, v: number[] = [], idx: number[] = [], cars: Stall[] = [], mats: TrampolineMat[] = [];
    const grid = t.terrain[0];
    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const fences = gardens.flatMap((q) => q.fences.map((f): Barrier => ({ id: q.id, seed: q.id, kind: f.kind, h: f.h, pts: f.pts, colour: f.colour, type: f.type, on: f.on, pillars: f.pillars, y: f.y })).concat((q.gates ?? []).map((f): Barrier => ({ id: q.id, seed: q.id, kind: 'fence', h: f.h, pts: f.pts, colour: f.colour, type: f.iron ? 'iron' : undefined, gate: true }))));
    addBarriers(grid, fences, hedge, g, { v, i: idx }, 1.6);
    for (const q of gardens) for (const d of q.decks ?? []) addDeck(d, g, { v, i: idx });
    for (const q of [hedge, g]) for (let i = 0; i < q.pos.length; i += 3) { q.pos[i] -= cx; q.pos[i + 2] -= cz; }
    for (const garden of gardens) for (const it of garden.things) {
        if (it.kind === 'tree') continue;
        const y = sampleGrid(grid, it.x, it.z);
        if (it.kind === 'car') cars.push(driveway(it));   // (drawn with the parked cars)
        else if (it.kind === 'bush') shrubs.push({ x: it.x, y, z: it.z, yaw: it.yaw, s: it.s, v: it.v });
        else {
            const m = thingModel(it.kind, it.v, it.s, day), to: [number, number, number] = [it.x - cx, y, it.z - cz];
            const first = g.count;
            g.append(m.rest, to, it.yaw);
            // (a flower bed follows the ground, over a slope too)
            if (it.kind === 'flowers') for (let i = first; i < g.count; i++) g.pos[i * 3 + 1]! += sampleGrid(grid, g.pos[i * 3]! + cx, g.pos[i * 3 + 2]! + cz) - y;
            if (m.leaves.count) {
                bushes.at.push(it.x, it.z);
                bushes.size.push(it.s);
                for (const leaves of [m.leaves, m.far]) { bushes.from.push(hedge.idx.length); hedge.append(leaves, to, it.yaw); }
            }
        }
        if (it.kind === 'trampoline') mats.push({ x: it.x, y: y + TRAMPOLINE_MAT, z: it.z });
        const box = SOLID[it.kind];
        if (!box) continue;
        const [hw, h, hd] = box, c = Math.cos(it.yaw), s = Math.sin(it.yaw), k = v.length / 3;
        for (const yy of [y - 0.3, y + h]) for (const [a, b] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) v.push(it.x + a * c + b * s, yy, it.z - a * s + b * c);
        for (const [p, q, r, u] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) idx.push(k + p, k + q, k + r, k + p, k + r, k + u);
    }
    bushes.from.push(hedge.idx.length);
    if (!g.count && !hedge.count && !cars.length && !shrubs.length) return null;
    return {
        at: [cx, cz],
        things: g.count ? pack(inParts(smallNormals(g.geometry()))) : null,
        hedges: hedge.count ? pack(smallNormals(hedge.geometry())) : null,
        bushes, shrubs,
        collider: idx.length ? { vertices: Float32Array.from(v), indices: Uint32Array.from(idx) } : null,
        cars, mats,
    };
}
