// Turns generated tile data into three.js objects + physics trimeshes.
import { atOnce } from './shadersAhead.ts';
import { tileLoose } from '../physics/props/outOfTheWay.ts';
import { topProps } from './ground/tops.ts';
import { BufferAttribute, Mesh, Group, type Material, type Object3D } from 'three';
import { createBuildingMaterial, type GenTile } from '@elmhood/town-kit';
import { paintGround, terrainMaterial } from './ground.ts';
import { standsOn } from './ground/standsOn.ts';
import { markingMaterial, surfaceMaterial } from './ground/materials.ts';
import { buildTrees, drifts, gutters, lawn, litter, meadow, undergrowth, windrows } from './nature/trees.ts';
import { logColliders, undergrowthOf, type Growth } from './nature/undergrowthPlan.ts';
import { clearingsOf } from './tileIndex.ts';
import { isWood, meadowOf } from './light/tileColour.ts';
import { placeTrees, trunkColliders } from './nature/placement.ts';
import { sampleGrid } from './terrain.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { buildBarriers } from './nature/barriers.ts';
import type { StreetData } from './ground/streetPaint.ts';
import type { Cut } from './ground/surf.ts';
import type { Gap } from './nature/gaps.ts';
import { tileBins } from '../places/routine.ts';
import { tileGrounds } from '../playing/tileGrounds.ts';
import { tileYards } from '../townsfolk/tileYards.ts';
import { tileDoors } from '../townsfolk/homeDoors.ts';
import { tileCats } from '../wildlife/tileCats.ts';
import { openings } from './gardens/ways.ts';
import { garageCars } from '../parking/parked.ts';
import type { Edges } from './gardens/overEdges.ts';
import { withYards, withoutYards } from './flatYard.ts';
import { drawGardens } from './gardens/gardens.ts';
import { withGardens } from './gardens/plan.ts';
import { places } from '../places/store.ts';
import { drawnFronts } from '../places/fronts.ts';
import { buildProps } from './props/furniture.ts';
import { setAside } from './props/lampsAside.ts';
import { addLamps, windowLamps, lampsAt, removeLamps } from '../sky/lamps.ts';
import { environment } from '../sky/environment.ts';
import { dayOfYear, seasonOf } from '../sky/season.ts';
import type { Slot } from '../bikes/store.ts';
import { railTile } from './rail/trackMesh.ts';
import { buildTownWater, shoreAt } from './water/townMesh.ts';
import { shoreOfTile } from './water/townWater.ts';
import { tracksOf } from './rail/towns.ts';
import { drawInView } from './inView.ts';
import { unpack, type Packed, type Trimesh } from './packed.ts';
import { AGAIN, type Step } from './slots.ts';
import { workTile, type TileJob, type TileWork } from './tileWork.ts';

/** ?gardens=off: the town without its gardens, for comparing. */
const GARDENS_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('gardens') === 'off';

export type { Trimesh } from './packed.ts';
export type TileObjects = {
    root: Object3D; colliders: Trimesh[];
    /** how many of `colliders`, from the first, are the ground (tileWork.ts) */
    ground: number;
    /** how many, from the first, are the ground or a building: the rest (furniture, fences, rails, trunks) a camera may pass */
    walls: number;
    /** what the hand-made buildings collide as, unless they say otherwise (Tile.tsx) */
    mass: Trimesh | null;
    /** the places in its bicycle stands */
    slots: Slot[];
    dispose(): void;
};

// procedural windows / doors / cladding from per-vertex facade data (one draw call per tile; the light ground's
// houses use it too, light/houseBatch.ts)
export const buildingMaterial = createBuildingMaterial();

/** What the worker is to make of a tile (tileWork.ts). */
export function tileJob(t: GenTile, hand: Iterable<string>, streets?: StreetData, cuts: Cut[] = [], edges?: Edges): TileJob {
    const ids = new Set(t.buildings.map((b) => b.id));
    return { tile: t, streets, hand: [...hand], shops: drawnFronts(places.list, t.buildings), doors: places.list.flatMap((p) => (p.b && p.door && ids.has(p.b) ? [[p.door.x, p.door.z] as [number, number]] : [])), gardens: !GARDENS_OFF, day: dayOfYear(environment.date), edges, cuts };
}

/** A tile's objects, filled in by `steps`: short ones, to run in order over some frames (slots.ts). */
export function assembleTile(t: GenTile, work: TileWork, gaps: Gap[] = [], streets?: StreetData): { objs: TileObjects; steps: Step[] } {
    const root = new Group();
    root.name = `tile ${t.id}`;
    const colliders = work.colliders, walls = colliders.length;   // (the parts' are thin: they come after)
    const disposables: { dispose(): void }[] = [];
    const { gardens, mass, bins, loose, cats, toil, play, garageCars: cars } = work;
    garageCars.set(t.id, cars);
    disposables.push({ dispose: () => { if (garageCars.get(t.id) === cars) garageCars.delete(t.id); } });
    tileBins.set(t.id, bins);
    tileLoose.set(t.id, loose);
    tileCats.set(t.id, cats);
    tileYards.set(t.id, toil);
    tileGrounds.set(t.id, play);
    disposables.push({ dispose: () => { if (tileBins.get(t.id) === bins) tileBins.delete(t.id); if (tileLoose.get(t.id) === loose) tileLoose.delete(t.id); if (tileCats.get(t.id) === cats) tileCats.delete(t.id); if (tileYards.get(t.id) === toil) tileYards.delete(t.id); if (tileGrounds.get(t.id) === play) tileGrounds.delete(t.id); } });   // (not those of a newer drawing)
    work.mass = null;
    // (what is dug out of its ground is in its height from now on: heightAt)
    if (work.sunk) t.terrain[0]!.sunk = work.sunk; else delete t.terrain[0]!.sunk;
    // what stands on a pavement stands on it, for whatever places it (furniture, seats, the townsfolk's benches)
    t.props = withoutYards(t.props);
    topProps(t, work.tops);
    t.props = withYards(t.props, work.yards);
    const fronts = work.homeDoors;
    tileDoors.set(t.id, fronts);
    disposables.push({ dispose: () => { if (tileDoors.get(t.id) === fronts) tileDoors.delete(t.id); } });
    // the light of the lamps by its houses' doors
    const doors = lampsAt(work.doorLamps), lampKey = `doors ${t.id}`;
    addLamps(lampKey, doors);
    // and out of its homes' windows
    const panes = windowLamps(work.windows), paneKey = `windows ${t.id}`;
    addLamps(paneKey, panes);
    disposables.push({ dispose: () => { removeLamps(lampKey, doors); removeLamps(paneKey, panes); } });
    const mesh = (p: Packed | null, material: Material | Material[], name: string, shadow: boolean) => {
        if (!p) return;
        const g = unpack(p), m = new Mesh(g, material);
        p.attributes = {}; p.index = null;   // (the geometry's now, to let go of: letGo.ts)
        m.name = name;
        m.receiveShadow = true;
        m.castShadow = shadow;
        if (g.userData.parts) drawInView(m);
        root.add(m);
        disposables.push(g);
        return m;
    };
    type Part = { object: Object3D; collider?: Trimesh | null; dispose(): void } | null;
    const part = (make: () => Part) => () => {
        const p = make();
        if (!p) return;
        root.add(p.object);
        if (p.collider) colliders.push(p.collider);
        disposables.push(p);
    };
    /** A part made a piece at a time, up to its next `yield` each time it is run. */
    const byPiece = (make: () => Generator<void, Part, void>): Step => {
        let it: Generator<void, Part, void> | null = null;
        return () => {
            const r = (it ??= make()).next();
            if (!r.done) return AGAIN;
            part(() => r.value)();
        };
    };
    const trees = placeTrees(withGardens(t, gardens));
    /** what grows and lies between a wood's trees */
    let under: Growth[] = [];
    const open = [...gaps, ...openings(gardens, t.barriers ?? [])];
    const steps: Step[] = [
        () => {
            const tex = paintGround(t, work.open, standsOn(t, gardens, trees, open, seasonOf(environment.date).leaves));
            work.open = {};   // (painted now: the tile's own steps and what lets go of it keep `work`)
            tex.flipY = true;
            // trenches / underpasses cut holes in the terrain, in the triangles they reach
            const shore = shoreOfTile(t.id);
            const tm = [atOnce(terrainMaterial(tex, [], !!shore)), ...(work.cuts.length ? [atOnce(terrainMaterial(tex, work.cuts, !!shore))] : [])];
            disposables.push(...tm, tex);
            const ground = mesh(work.terrain, tm, 'terrain', false)!.geometry, all = ground.index!.count;
            if (shore) ground.setAttribute('aShore', new BufferAttribute(shoreAt(ground.getAttribute('position').array as Float32Array, t.terrain[0]!, shore), 2));
            if (work.clear) ground.addGroup(0, work.clear, 0);
            if (work.clear < all) ground.addGroup(work.clear, all - work.clear, 1);
            mesh(work.surface, surfaceMaterial, 'ground-surfaces', false);
            mesh(work.structures, surfaceMaterial, 'ground-structures', true);
            mesh(work.marks, markingMaterial, 'road-markings', false);
            mesh(work.buildings, buildingMaterial, 'buildings', true);
        },
        // Trees, hedges / fences / walls, street furniture (see nature/ and props/)
        part(() => buildTrees(t, trees)),
        part(() => litter(t, trees, work.litter)),
        part(() => windrows(t, work.rows)),
        part(() => gutters(t, work.gutters)),
        part(() => drifts(t, trees)),
        () => { under = undergrowthOf(t.trees.flatMap((w) => (w[3]?.[0] === 'f' ? [[w[0], w[1]] as const] : [])), t.bounds); },
        part(() => undergrowth(t, under, (x, z) => isWood(t, x, z))),
        part(() => lawn(t, work.lawn)),
        part(() => meadow(t, meadowOf(t, clearingsOf(t.tx, t.ty)))),
        // its lakes' water (water/townMesh.ts)
        part(() => buildTownWater(t.id)),
        part(() => buildBarriers(t, open)),
        part(() => buildProps(setAside(t, work.lamps), streets?.signs, streets?.things, work.stands, work.tops)),
        byPiece(function* () { const tracks = tracksOf(t.id, t.tx, t.ty); return tracks && (yield* railTile(t, tracks)); }),
        part(() => drawGardens(t, work.garden)),
        // every tree's trunk is solid: one trimesh of prisms for the whole tile (physics/trunks.ts)
        () => { if (trees.length) colliders.push(trunkTrimesh(trunkColliders(trees))); },
        () => { const logs = logColliders(under.filter((g) => g.kind === 'log' && isWood(t, g.x, g.z)), (x, z) => sampleGrid(t.terrain[0], x, z)); if (logs.length) colliders.push(trunkTrimesh(logs)); },
    ];
    return { objs: { root, colliders, ground: work.groundPieces, walls, mass, slots: work.stands.flatMap((s) => s.slots), dispose: () => disposables.forEach((d) => d.dispose()) }, steps };
}

/** A tile all at once, here and now. */
export function buildTile(t: GenTile, skipBuildings: Set<string>, gaps: Gap[] = [], streets?: StreetData): TileObjects {
    const { objs, steps } = assembleTile(t, workTile(tileJob(t, skipBuildings, streets)), gaps, streets);
    for (const s of steps) while (s() === AGAIN);
    return objs;
}
