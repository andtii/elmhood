// The heavy part of making a tile (its ground, its gardens' plan, its buildings): numbers in,
// numbers out, no pictures, so it runs in a worker (tile.worker.ts) beside the game. Pure.
import { BufferGeometry, BufferAttribute } from 'three';
import { MeshBuilder, OPEN_KINDS, addBuilding, balconyThings, cellarGate, doorLamps, doorStep, groundWindows, homeDoors, homesIn, openPicture, openingsFit, outhouseDetails, type BalconySeason, type GenTile, type HomeDoor, type OpenKind, type XZ } from '@elmhood/town-kit';
import { cutLast, cutTerrainCollider, shapeGround } from './ground/shape.ts';
import type { Cut } from './ground/surf.ts';
import { digOut, drawWalls } from './ground/cellarDrive.ts';
import type { Sunk } from '../../../../packages/protocol/src/sunk.ts';
import type { StreetData } from './ground/streetPaint.ts';
import { planGardens, withGardens, type Garden } from './gardens/plan.ts';
import { covered } from './gardens/models.ts';
import type { Edges } from './gardens/overEdges.ts';
import { binsOf, type Bins } from '../places/routine.ts';
import { inTheWay, looseProps } from '../physics/props/outOfTheWay.ts';
import type { Spawn } from '../physics/props/spawn.ts';
import { stallsOf, type Stall } from '../parking/parked.ts';
import { catsOf } from '../wildlife/cats.ts';
import { playGrounds, type Ground } from '../playing/ground.ts';
import { yardsOf, type Yard } from '../townsfolk/yardwork.ts';
import type { Herd } from '../wildlife/herds.ts';
import { carsAt, garagesOf } from './gardens/garageDrives.ts';
import { lampsAside, setAside, type Aside } from './props/lampsAside.ts';
import { inParts } from './inView.ts';
import { gardenGeo, type GardenGeo } from './gardens/gardenGeo.ts';
import { siteOf } from './site.ts';
import { byHand, clearBays, standingIn } from './standing.ts';
import { drawYards, worksYards } from './worksYard.ts';
import { drawPitches } from './pitches.ts';
import { drawPlay } from './playgrounds.ts';
import { drawFieldWalls, unpackWalls } from './fieldWalls.ts';
import { drawFlatYards, flatYards, withoutYards } from './flatYard.ts';
import { ROAD_LIFT } from './ground/roads.ts';
import { sampleGrid } from './terrain.ts';
import { groundStands, standAt, standsOf, type Stand } from '../bikes/stands.ts';
import { propTops, type Tops } from './ground/tops.ts';
import { gutters, litterTops, windrowsOf } from './nature/litterPlan.ts';
import { placeTrees } from './nature/placement.ts';
import { bedLook, lawnMask, lawnOf } from './nature/lawnPlan.ts';
import { monthOf, sitsOut } from '../sky/season.ts';
import { buffersOf, inPieces, pack, type Packed, type Trimesh } from './packed.ts';

export type TileJob = {
    tile: GenTile; streets?: StreetData;
    /** hand-made buildings (building ids): drawn by their own code */
    hand: string[];
    /** where shops have fronts of their own, by their doors: no steps or porch there */
    shops: XZ[];
    /** the doors of all the places in its buildings, with a front or not: no bin before them (`shops` unless said) */
    doors?: XZ[];
    gardens: boolean;
    /** the day of the year, for what grows in the gardens' beds */
    day?: number;
    /** the gardens' ways that go on over its edges (gardens/overEdges.ts) */
    edges?: Edges;
    /** where a hall has the terrain left out (a stairwell) */
    cuts?: Cut[];
};
export type TileWork = {
    /** where its houses have their wheelie bins (places/Routine.tsx draws them) */
    bins: Bins[];
    /** the places before garages where a car may stand: on a drive (parking/nearby.ts) */
    garageCars: Stall[];
    /** the lamps that stand elsewhere than the tile's data has them, out of the gardens' ways */
    lamps: Aside;
    gardens: Garden[];
    /** the cats at its villas, and their places (wildlife/Cats.tsx) */
    cats: Herd[];
    /** the gardens somebody may work in (townsfolk/Gardeners.tsx) */
    toil: Yard[];
    /** its playgrounds as children play on them (playing/Children.tsx) */
    play: Ground[];
    /** the gardens made (gardens/gardens.ts draws them) */
    garden: GardenGeo | null;
    terrain: Packed;
    /** its open ground's colours by what the map says there, a picture each (town-kit's open-ground.ts), for the ground's picture */
    open: OpenPictures;
    surface: Packed | null; structures: Packed | null; marks: Packed | null;
    cuts: Cut[];
    /** this many of the terrain's indices come first that no cut reaches */
    clear: number;
    /** the benches and bins of the flats' yards (flatYard.ts), for the tile's props */
    yards: GenTile['props'];
    /** the bicycle stands, on the ground */
    stands: Stand[];
    /** the street surface the props, the street's things and its signs stand on, where it is over the terrain (ground/tops.ts) */
    tops: Tops;
    /** the pavements its trees' fallen leaves lie on (nature/litterPlan.ts litterTops) */
    litter: Float32Array;
    /** the leaves the wind has gathered by its houses, hedges and walls (windrowsOf there) */
    rows: Float32Array;
    /** and those along its streets' kerbs (gutters there) */
    gutters: Float32Array;
    /** what grows in its lawns (nature/lawnPlan.ts) */
    lawn: Float32Array;
    /** what is dug out of its ground */
    sunk?: Sunk[];
    buildings: Packed | null;
    /** the lamps by the made-up buildings' doors that are on: x, y, z of each */
    doorLamps: Float32Array;
    /** the windows of its homes' ground floors: six numbers each (town-kit's window-light.ts) */
    windows: Float32Array;
    /** its homes' front doors (town-kit's home-doors.ts) */
    homeDoors: HomeDoor[];
    colliders: Trimesh[];
    /** how many of `colliders`, from the first, are the ground one stands on: the terrain and the street surfaces and structures (ground/topAt.ts) */
    groundPieces: number;
    /** the bins, crates, balls and cones one can push over, where each starts */
    loose: Spawn[];
    /** what the hand-made buildings' generated blocks collide as */
    mass: Trimesh | null;
};

/** A shop's front reaches this far from its door (m). */
export const FRONT = 4;

/** What the balconies have out on a day of the year: midsummer unless said, as the gardens. */
export function balconySeason(day = 180): BalconySeason {
    const bed = bedLook(day);
    return { boxes: bed === 'flowers' ? 'flowers' : bed === 'leaves' || bed === 'bulbs' ? 'leaves' : 'none', out: sitsOut(monthOf(day)) };
}

/** The physics takes about a millisecond for a thousand triangles (on a fast computer). */
const PIECE = 6000;

export function workTile({ tile, streets, hand, shops, doors = shops, gardens: garden, edges, day, cuts: halls = [] }: TileJob): TileWork {
    const t: GenTile = { ...tile, props: withoutYards(tile.props) }, skip = new Set(hand), shopAt = (x: number, z: number) => shops.some((p) => Math.hypot(p[0] - x, p[1] - z) < FRONT);
    const lawn: GenTile['terrain'][0] = { ...t.terrain[0], sunk: undefined }, n = lawn.n;   // (without what was dug when it was made before)
    let g = lawn;
    t.terrain = [g, ...t.terrain.slice(1)];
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

    const site = siteOf(t, [...(streets ? standingIn(streets) : []), ...byHand(t.id)]);
    const gardens = garden ? planGardens(t, (id) => skip.has(id), site, garagesOf(streets), edges) : [];
    const flats = garden ? flatYards(t, (id) => skip.has(id), site, gardens, edges?.doors) : { gardens: [], props: [], racks: [], things: [] };
    gardens.push(...flats.gardens);
    // a garage with a car parked before it (parking/) has that one
    const garageCars = streets && garden ? carsAt(t, streets, gardens, site) : [];
    if (streets) clearBays(gardens, streets, garageCars);
    const bins = binsOf(t, gardens), has = new Set(bins.map((b) => b.id));
    // (those seen are the same ones: drawn once)
    for (const g of gardens) if (has.has(g.id)) g.things = g.things.filter((x) => x.kind !== 'bins');
    const made = gardens.length ? gardenGeo(t, gardens, day) : null;
    // the drives down to garages in cellars: from here on they are in the ground's height, and the doors stand as low as each came out
    const down = gardens.flatMap((q) => q.down ?? []), feet = new Map(gardens.flatMap((q) => (q.id && q.down ? [[q.id, q.down.foot] as const] : [])));
    if (t.buildings.some((b) => cellarGate(b, lawn))) t.buildings = openingsFit(t.buildings, lawn, (b) => feet.get(b.id) ?? null);
    if (down.length) t.terrain = [g = { ...lawn, sunk: down }, ...t.terrain.slice(1)];
    // roads, kerbs, pavements, paths, markings, bridges, underpasses, platforms (geometry + colliders)
    const ground = shapeGround(t, streets, gardens.flatMap((q) => q.strips), gardens.flatMap((q) => (q.id && q.down) || []));
    const dug = digOut(g, [{ of: pos, each: 3 }, { of: uv, each: 2 }, { of: tg.getAttribute('normal').array as Float32Array, each: 3 }], idx, down);
    if (down.length) dug.of.forEach((of, k) => tg.setAttribute(['position', 'uv', 'normal'][k]!, new BufferAttribute(of, k === 1 ? 2 : 3)));
    const cuts = [...ground.cuts, ...halls], drawn = cutLast(dug.of[0]!, dug.idx, cuts);
    tg.setIndex(new BufferAttribute(Uint16Array.from(drawn.index), 1));
    const colliders: Trimesh[] = [cutTerrainCollider(dug.of[0]!, dug.idx, cuts), ...ground.colliders];

    // Generated buildings, merged into one mesh
    const mb = new MeshBuilder(), solid = new MeshBuilder(), block = new MeshBuilder(), lit: number[] = [], fronts: HomeDoor[] = [];
    for (const b of t.buildings) {
        if (skip.has(b.id)) { addBuilding(block, b); continue; }
        const foot = feet.get(b.id), opts = { ...site.door(b), ...(foot !== undefined && { sink: (b.ground ?? b.base) - foot + 0.3 }) };
        // a shop's own front stands at its door (places/Shops.tsx): no porch there
        addBuilding(mb, b, { ...opts, details: { solid, site: opts, bare: shopAt } });
        addBuilding(solid, b, { ...opts, against: undefined }); // what you bump into: the house itself, and its porch (its walls whole)
        for (const at of doorLamps(mb, b, opts, opts)) if (!shopAt(at[0], at[2])) lit.push(...at);
        for (const d of homeDoors(b, opts, opts)) if (!shopAt(d.x, d.z)) fronts.push(d);
        doorStep(mb, b, opts, opts, shopAt);
        outhouseDetails(mb, b, opts, solid);
        balconyThings(mb, b, opts, balconySeason(day));
    }
    for (const q of gardens) if (q.id && q.down) drawWalls([mb, solid], q.down, (x, z) => sampleGrid(lawn, x, z));
    // what stands in the works' yards, in the buildings' mesh
    drawYards(worksYards(t, (id) => skip.has(id), site), mb, solid, (x, z) => sampleGrid(g, x, z));
    drawFlatYards(flats.things, mb, solid, (x, z) => sampleGrid(g, x, z));
    drawPlay(t.id, mb, solid, (x, z) => sampleGrid(g, x, z));
    drawPitches(t.bounds, mb, solid, (x, z) => sampleGrid(g, x, z));
    drawFieldWalls(unpackWalls(edges?.walls, t.bounds), mb, solid, g);
    const windows = Float32Array.from(groundWindows(mb, (x, z) => sampleGrid(g, x, z)).filter((_, i, a) => !shopAt(a[i - i % 6]!, a[i - i % 6 + 2]!)));
    const buildings = mb.triangles ? pack(inParts(mb.geometry())) : null;
    if (buildings) colliders.push(solid.trimesh());
    const packed = (geo: BufferGeometry | null) => geo && pack(geo);
    const under = colliders.slice(0, 1 + ground.colliders.length).flatMap((m) => inPieces(m, PIECE)), over = colliders.slice(1 + ground.colliders.length).flatMap((m) => inPieces(m, PIECE));
    const stands = [...standsOf(t, streets), ...flats.racks.map(({ p, a }) => standAt(p, a))];
    const surfaces = [ground.surface, ground.structures].map((s) => s && { position: s.attributes.position.array, index: s.index!.array });
    groundStands(stands, g, surfaces);
    const trees = placeTrees(withGardens(t, gardens));
    const lamps = lampsAside(t, gardens, site), tops = propTops(setAside(t, lamps), streets, surfaces);
    return {
        ...(down.length && { sunk: down.map(({ a, b, w, foot, level, top }) => ({ a, b, w, foot, level, top })) }),
        loose: looseProps(tile, inTheWay(t, gardens, site, (id) => skip.has(id), doors), (id) => skip.has(id), streets), bins, garageCars: stallsOf(garageCars), lamps, gardens, cats: catsOf(t, gardens, site), toil: yardsOf(t, gardens, site), play: playGrounds(t, site), garden: made, terrain: pack(inParts(tg, drawn.clear)), open: openOf(t), clear: drawn.clear, cuts, stands, tops, lawn: lawnOf(lawnMask(t, t.homes ?? homesIn(t.buildings), surfaces.map((q) => q ?? null), [...gardens.flatMap((q) => q.strips), ...covered(gardens)])), yards: flats.props, doorLamps: Float32Array.from(lit), windows, homeDoors: fronts, buildings,
        litter: litterTops(trees, t.terrain[0], surfaces), rows: windrowsOf(t, gardens, trees, t.terrain[0], surfaces), gutters: gutters(ground.kerbs, trees, t.terrain[0], ROAD_LIFT),
        surface: packed(ground.surface && inParts(ground.surface)), structures: packed(ground.structures && inParts(ground.structures)), marks: packed(ground.marks && inParts(ground.marks)),
        colliders: [...under, ...over], groundPieces: under.length,
        mass: block.triangles ? block.trimesh() : null,
    };
}

export type OpenPictures = Partial<Record<OpenKind, Uint8ClampedArray<ArrayBuffer>>>;
/** Its fields, of the kinds it has. */
function openOf(t: GenTile): OpenPictures {
    const out: OpenPictures = {}, homes = t.homes ?? homesIn(t.buildings);
    for (const k of OPEN_KINDS) { const p = k === 'base' || t.areas.some((a) => a.kind === k && !a.mown) ? openPicture(k, t.bounds.minX, t.bounds.minZ, 250, homes) : null; if (p) out[k] = p; }
    return out;
}

export const buffersOfWork = (w: TileWork) => [...Object.values(w.open).map((p) => p.buffer), ...buffersOf(
    [w.terrain, w.surface, w.structures, w.marks, w.buildings, w.garden?.things ?? null, w.garden?.hedges ?? null],
    [...w.colliders, ...(w.mass ? [w.mass] : []), ...(w.garden?.collider ? [w.garden.collider] : [])],
)];
