// The light ground's houses (houses.ts) stood up and made, in the light worker: each a generated building
// in the countryside's look (town-kit country-look.ts), its floor at the highest point of its footprint and
// its walls down to the lowest (a plinth on the downhill side, as the towns' tiles have it); all of a cell's
// in one mesh, with what is solid of them.
import { MeshBuilder, addBuilding, countryLook, roundBale, boulderHeap, SMALL_HEIGHT, woodpile, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { sampleGrid } from '../../../../../packages/protocol/src/pastEdge.ts';
import type { Cairn } from './woodEdge.ts';
import type { Place } from './farms.ts';
import { blocked, ringOf, samples, type FarHouse, type Keep } from './houses.ts';
import { drawFieldWalls, type FieldWall } from '../fieldWalls.ts';
import { pack, type Packed, type Trimesh } from '../packed.ts';

/** How steep a plot may be before a house is left out (m between its highest and lowest point). */
export const STEEPEST = 4;

/** House h as a generated building standing on the ground `keep` gives, or null: it can't stand there. `barn`: that is what it is taken for (farms.ts). */
export function standing(h: FarHouse, keep: Keep, barn = false): GenBuilding | null {
    const ring = ringOf(h);
    if (ring.length < 3 || blocked(ring, keep)) return null;
    let hi = -Infinity, lo = Infinity;
    for (const [x, z] of samples(ring)) { const y = keep.ground(x, z); hi = Math.max(hi, y); lo = Math.min(lo, y); }
    if (hi - lo > STEEPEST) return null;
    const small = countryLook({ id: h.i, kind: h.k, area: h.a } as GenBuilding).kind === 'small';
    const b: GenBuilding = {
        id: h.i, kind: barn ? 'barn' : small && h.k === 'yes' ? 'garage' : h.k, footprint: ring, base: Math.round((hi + 0.05) * 100) / 100, ground: Math.round(lo * 100) / 100,
        height: small && !h.s ? SMALL_HEIGHT : h.h / 10, levels: h.l,
        roof: { shape: h.r, height: small && !h.s ? Math.min(h.rh / 10, 1.4) : h.rh / 10 }, heightSource: h.s ? 'osm' : 'default', rect: h.f,
        obb: { cx: h.o[0] / 10, cz: h.o[1] / 10, angle: h.o[2] / 1e4, len: h.o[3] / 10, wid: h.o[4] / 10 }, area: h.a,
    };
    if (h.r !== 'flat') b.roof.ridge = b.obb.angle;
    return b;
}

/** What is round a cell's houses: where each looks, all that reach into the cell, and the places (farms.ts), the heaps of stones in the fields (woodEdge.ts). */
export type Round = { faces: ReadonlyMap<string, XZ>; near: readonly FarHouse[]; places: readonly Place[]; stones?: readonly Cairn[] };
const NOTHING: Round = { faces: new Map(), near: [], places: [] };

/** A cell's houses, and the walls along its fields on its ground `grid`, in one mesh (the building material's attributes: windows in the shader, lit at night) and
 *  what you bump into; null when it has none. */
export function houseMesh(houses: GenBuilding[], walls: readonly FieldWall[] = [], grid?: GenTile['terrain'][0], round: Round = NOTHING): { mesh: Packed; solid: Trimesh } | null {
    if (!houses.length && !walls.length && !round.places.length && !round.stones?.length) return null;
    const m = new MeshBuilder(), solid = new MeshBuilder(), rings = round.near.map((h) => ({ id: h.i, ring: ringOf(h) }));
    for (const b of houses) {
        const look = countryLook(b);
        // (its door looks at its yard, and what goes with a house or a barn is on it: a chimney, steps, a porch, gates)
        const site = { street: round.faces.get(b.id), taken: (x: number, z: number) => rings.some((r) => r.id !== b.id && inRing(r.ring, x, z)), groundAt: grid && ((x: number, z: number) => sampleGrid(grid, x, z)) };
        addBuilding(m, b, { wallColour: look.wall, roofColour: look.roof, ...site, details: { solid, site } });
        addBuilding(solid, b, { wallColour: look.wall, roofColour: look.roof, noRoof: true, ...site });
    }
    if (grid) {
        const n = (grid.n - 1) * grid.step, [x0, z0] = grid.origin, here = (x: number, z: number) => x >= x0 && x < x0 + n && z >= z0 && z < z0 + n, yard = { m, solid, y: (x: number, z: number) => sampleGrid(grid, x, z), month: 6 };
        for (const s of round.stones ?? []) boulderHeap(yard, s.x, s.z, s.r, s.h);
        for (const { bales, wood } of round.places) {
            for (const { x, z, angle } of bales) if (here(x, z)) roundBale(yard, x, z, angle);
            if (wood && here(wood.x, wood.z)) woodpile(yard, wood.x, wood.z, wood.angle);
        }
    }
    if (grid) drawFieldWalls(walls, m, solid, grid);
    const t = solid.trimesh();
    return { mesh: pack(m.geometry()), solid: t };
}
