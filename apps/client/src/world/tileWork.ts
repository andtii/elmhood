// The heavy part of making a tile (its ground, its gardens' plan, its buildings): numbers in,
// numbers out, no pictures, so it runs in a worker (tile.worker.ts) beside the game. Pure.
import { BufferGeometry, BufferAttribute } from 'three';
import { MeshBuilder, addBuilding, type GenTile } from '@elmhood/town-kit';
import { cutLast, cutTerrainCollider, shapeGround } from './ground/shape.ts';
import type { Cut } from './ground/surf.ts';
import type { StreetData } from './ground/streetPaint.ts';
import { planGardens, type Garden } from './gardens/plan.ts';
import { gardenGeo, type GardenGeo } from './gardens/gardenGeo.ts';
import { siteOf } from './site.ts';
import { clearBays, standingIn } from './standing.ts';
import { sampleGrid } from './terrain.ts';
import { groundStands, standsOf, type Stand } from '../bikes/stands.ts';
import { propTops, type Tops } from './ground/tops.ts';
import { buffersOf, inPieces, pack, type Packed, type Trimesh } from './packed.ts';

export type TileJob = {
    tile: GenTile; streets?: StreetData;
    /** hand-made buildings (building ids): drawn by their own code */
    hand: string[];
    /** buildings with a shop's own front: no porch there */
    shops: string[];
    gardens: boolean;
    /** where a hall has the terrain left out (a stairwell) */
    cuts?: Cut[];
};
export type TileWork = {
    gardens: Garden[];
    /** the gardens made (gardens/gardens.ts draws them) */
    garden: GardenGeo | null;
    terrain: Packed;
    surface: Packed | null; structures: Packed | null; marks: Packed | null;
    cuts: Cut[];
    /** this many of the terrain's indices come first that no cut reaches */
    clear: number;
    /** the bicycle stands, on the ground */
    stands: Stand[];
    /** the street surface the props, the street's things and its signs stand on, where it is over the terrain (ground/tops.ts) */
    tops: Tops;
    buildings: Packed | null;
    colliders: Trimesh[];
    /** how many of `colliders`, from the first, are the ground one stands on: the terrain and the street surfaces and structures (ground/topAt.ts) */
    groundPieces: number;
    /** what the hand-made buildings' generated blocks collide as */
    mass: Trimesh | null;
};

/** The physics takes about a millisecond for a thousand triangles (on a fast computer). */
const PIECE = 6000;

export function workTile({ tile: t, streets, hand, shops, gardens: garden, cuts: halls = [] }: TileJob): TileWork {
    const skip = new Set(hand), shop = new Set(shops);
    const g = t.terrain[0], n = g.n;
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
    tg.setAttribute('position', new BufferAttribute(pos, 3));
    tg.setAttribute('uv', new BufferAttribute(uv, 2));
    tg.setIndex(idx);
    tg.computeVertexNormals();

    const site = siteOf(t, streets ? standingIn(streets) : []);
    const gardens = garden ? planGardens(t, (id) => skip.has(id), site) : [];
    // a garage with a car parked before it (parking/) has that one
    if (streets) clearBays(gardens, streets);
    const made = gardens.length ? gardenGeo(t, gardens) : null;
    // roads, kerbs, pavements, paths, markings, bridges, underpasses, platforms (geometry + colliders)
    const ground = shapeGround(t, streets, gardens.flatMap((q) => q.strips));
    const cuts = [...ground.cuts, ...halls], drawn = cutLast(pos, idx, cuts);
    tg.setIndex(new BufferAttribute(Uint16Array.from(drawn.index), 1));
    const colliders: Trimesh[] = [cutTerrainCollider(pos, idx, cuts), ...ground.colliders];

    // Generated buildings, merged into one mesh
    const mb = new MeshBuilder(), solid = new MeshBuilder(), block = new MeshBuilder();
    const groundAt = (x: number, z: number) => sampleGrid(g, x, z);
    for (const b of t.buildings) {
        if (skip.has(b.id)) { addBuilding(block, b); continue; }
        const { cx, cz } = b.obb, around = site.near(cx, cz, 45);
        const opts = { street: site.street(cx, cz), taken: (x: number, z: number) => around.taken(x, z, b.id) };
        // a shop's own front stands at its door (places/Shops.tsx): no porch there
        addBuilding(mb, b, { ...opts, details: { solid, site: { taken: opts.taken, groundAt }, bare: shop.has(b.id) } });
        addBuilding(solid, b, opts); // what you bump into: the house itself, and its porch
    }
    const buildings = mb.triangles ? pack(mb.geometry()) : null;
    if (buildings) colliders.push(solid.trimesh());
    const packed = (geo: BufferGeometry | null) => geo && pack(geo);
    const stands = standsOf(t, streets);
    const surfaces = [ground.surface, ground.structures].map((s) => s && { position: s.attributes.position.array, index: s.index!.array });
    groundStands(stands, g, surfaces);
    const tops = propTops(t, streets, surfaces);
    return {
        gardens, garden: made, terrain: pack(tg), clear: drawn.clear, cuts, stands, tops, buildings,
        surface: packed(ground.surface), structures: packed(ground.structures), marks: packed(ground.marks),
        colliders: colliders.flatMap((m) => inPieces(m, PIECE)),
        groundPieces: colliders.slice(0, 1 + ground.colliders.length).flatMap((m) => inPieces(m, PIECE)).length,
        mass: block.triangles ? block.trimesh() : null,
    };
}

export const buffersOfWork = (w: TileWork) => buffersOf(
    [w.terrain, w.surface, w.structures, w.marks, w.buildings, w.garden?.things ?? null, w.garden?.hedges ?? null],
    [...w.colliders, ...(w.mass ? [w.mass] : []), ...(w.garden?.collider ? [w.garden.collider] : [])],
);
