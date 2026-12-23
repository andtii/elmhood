// The light ground's houses (houses.ts) stood up and made, in the light worker: each a generated building
// in the countryside's look (town-kit country-look.ts), its floor at the highest point of its footprint and
// its walls down to the lowest (a plinth on the downhill side, as the towns' tiles have it); all of a cell's
// in one mesh, with what is solid of them.
import { MeshBuilder, addBuilding, countryLook, SMALL_HEIGHT, type GenBuilding, type GenTile } from '@elmhood/town-kit';
import { blocked, ringOf, samples, type FarHouse, type Keep } from './houses.ts';
import { drawFieldWalls, type FieldWall } from '../fieldWalls.ts';
import { pack, type Packed, type Trimesh } from '../packed.ts';

/** How steep a plot may be before a house is left out (m between its highest and lowest point). */
export const STEEPEST = 4;

/** House h as a generated building standing on the ground `keep` gives, or null: it can't stand there. */
export function standing(h: FarHouse, keep: Keep): GenBuilding | null {
    const ring = ringOf(h);
    if (ring.length < 3 || blocked(ring, keep)) return null;
    let hi = -Infinity, lo = Infinity;
    for (const [x, z] of samples(ring)) { const y = keep.ground(x, z); hi = Math.max(hi, y); lo = Math.min(lo, y); }
    if (hi - lo > STEEPEST) return null;
    const small = countryLook({ id: h.i, kind: h.k, area: h.a } as GenBuilding).kind === 'small';
    const b: GenBuilding = {
        id: h.i, kind: small && h.k === 'yes' ? 'garage' : h.k, footprint: ring, base: Math.round((hi + 0.05) * 100) / 100, ground: Math.round(lo * 100) / 100,
        height: small && !h.s ? SMALL_HEIGHT : h.h / 10, levels: h.l,
        roof: { shape: h.r, height: small && !h.s ? Math.min(h.rh / 10, 1.4) : h.rh / 10 }, heightSource: h.s ? 'osm' : 'default', rect: h.f,
        obb: { cx: h.o[0] / 10, cz: h.o[1] / 10, angle: h.o[2] / 1e4, len: h.o[3] / 10, wid: h.o[4] / 10 }, area: h.a,
    };
    if (h.r !== 'flat') b.roof.ridge = b.obb.angle;
    return b;
}

/** A cell's houses, and the walls along its fields on its ground `grid`, in one mesh (the building material's attributes: windows in the shader, lit at night) and
 *  what you bump into; null when it has none. */
export function houseMesh(houses: GenBuilding[], walls: readonly FieldWall[] = [], grid?: GenTile['terrain'][0]): { mesh: Packed; solid: Trimesh } | null {
    if (!houses.length && !walls.length) return null;
    const m = new MeshBuilder(), solid = new MeshBuilder();
    for (const b of houses) {
        const look = countryLook(b);
        addBuilding(m, b, { wallColour: look.wall, roofColour: look.roof });
        addBuilding(solid, b, { wallColour: look.wall, roofColour: look.roof, noRoof: true });
    }
    if (grid) drawFieldWalls(walls, m, solid, grid);
    const t = solid.trimesh();
    return { mesh: pack(m.geometry()), solid: t };
}
