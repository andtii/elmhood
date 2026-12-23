// `pnpm audit:town [tile...]`: finds what looks wrong in the town by itself (townRules.ts has the rules): grass in the
// roadways, fences on the tracks, buildings over or under the ground, doors into the air, paths that end in nothing.
// It makes each tile as the client does (world/tileWork.ts: its ground, gardens and houses; what is made by hand with
// tools/pipeline's hand-made.ts, its rules in madeRules.ts) and looks at that and at the tile's data; a list to work from, not a gate. Reads only what is committed, writes nothing but what is asked for.
//
//   pnpm audit:town                       every town: the count per kind, Älmhult's parts and each of the region's towns, and the 30 worst places
//   pnpm audit:town --town diö            one town (almhult: Älmhult alone, half the time)
//   pnpm audit:town +0_+0 -1_+0           those tiles
//   pnpm audit:town --streets             instead: which homes nobody has looked at in life yet, street by street (streetsLeft.ts)
//   pnpm audit:town --alike               instead: how alike neighbours are, those seen in life and those made up (alike.ts)
//   pnpm audit:town --gardens             instead: what in the gardens can't be so (gardenRules.ts); those a line in looks.ts lays out are marked "seen"
//   pnpm audit:town --kind on-track       one kind (its name is in townRules.ts, KINDS)
//   --top <n>   so many places (0: all)   --json <file>   every one of them, as JSON
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MeshBuilder, NEIGHBOURS, addBuilding, buildingFacade, cutWindows, frontDoor, houseLook, isHouse, isVilla, nearCopy, placeOpenings, type GenBuilding, type GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { sampleGrid } from '../../packages/protocol/src/gridHeight.ts';
import { BUILT_UP_LAND, onBuiltUp, streetEdges } from '../../packages/protocol/src/frontage.ts';
import { StreetSides, barriersOff } from '../../packages/protocol/src/barriersOff.ts';
import { pavementsOn } from '../../packages/protocol/src/pavements.ts';
import { villaFronts } from '../../packages/protocol/src/villaFronts.ts';
import { BY_BENCH, pathsOn } from '../../packages/protocol/src/pathsOn.ts';
import { edgeDist, lineDist, outsideDist, segDist } from '../../packages/protocol/src/segment.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { SURF, cutDist } from '../../apps/client/src/world/ground/surf.ts';
import { OVER } from '../../apps/client/src/world/ground/tops.ts';
import type { StreetData } from '../../apps/client/src/world/ground/streetPaint.ts';
import { frontsOf, withPast, withoutFelled } from '../../apps/client/src/world/gardens/overEdges.ts';
import { stepsUp } from '../../apps/client/src/world/handSteps.ts';
import { drawnFronts } from '../../apps/client/src/places/fronts.ts';
import type { TownPlace } from '../../packages/protocol/src/places.ts';
import { RIGHT, isRight } from './auditRight.ts';
import { Heights } from '../../apps/client/src/world/triangles.ts';
import { YARD } from '../../apps/client/src/world/gardens/ways.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { FRONT, workTile } from '../../apps/client/src/world/tileWork.ts';
import { almhultTileIds, areaKey, townKeys, townTileIds } from '../pipeline/src/town-tiles.ts';
import { flag, opt } from './args.ts';
import { edgeWays } from './edgeWays.ts';
import { gardenFaults, treeFaults } from './gardenRules.ts';
import { beforeGarage } from '../../apps/client/src/parking/parked.ts';
import { scattered } from '../../apps/client/src/world/nature/clearings.ts';
import { isPath } from '../../apps/client/src/world/nature/offPaths.ts';
import { airFaults, beforeDoor, hangFaults, madeDoorFaults, met, piecesOf, wayFaults } from './madeRules.ts';
import { openWorkshop, type HandMade, type Workshop } from '../pipeline/src/hand-made.ts';
import { TRAITS, alike, family, gardenTraits, yardTraits, type Alike } from './alike.ts';
import { streetsLeft, type Home, type StreetLeft } from './streetsLeft.ts';
import { json, loadedTile, type Loaded } from './loadedTiles.ts';
import { KINDS, Plan, Raster, SURFACE, called, cutPavements, doorFaults, endFaults, hollows, joined, lineFaults, meantAlike, overPaths, overlapFaults, places, posOf, scraps, seen, standingFaults, streetFaults, stripGap, stuffOf, surfaceFlips, thingFaults, topOf, twins, type Edge, type Fault, type Kind, type Road } from './townRules.ts';

const ROOT = resolve(import.meta.dirname, '../..');
/** How far below its lowest ground a generated building's walls go (town-kit's massing.ts). */
const SINK = 0.6;
/** (for walls that are only measured) */
const NOWHERE = null as unknown as MeshBuilder;
/** What a roadway is drawn as. */
const DRIVEN = [SURF.asphalt, SURF.gravel, SURF.setts];
/** The shader's front door on a house stands this high over the floor, where it wasn't seen to stand (`doorY`: town-kit's house-details.ts). */
const SILL = 0.3;
/** Half that door with its casing (m). */
const LEAF = 0.65;

/** The gardens' ways that go on in the next tile, and the ground past the edges. */
let over: ReturnType<typeof edgeWays> | undefined;
const held = new Map<string, Loaded | null>();
/** A tile as the client loads it (loadedTiles.ts). */
function tileOf(id: string): Loaded | null {
    let v = held.get(id);
    if (v !== undefined) return v;
    v = loadedTile(ROOT, id, frontsOf((over ??= edgeWays(ROOT))[id]));
    // every pavement of slabs here: by that the rules tell what one walks on from what one drives on
    if (v) v = { ...v, t: { ...withoutFelled(withPast(v.t, over[id]), over[id]), roads: v.t.roads.map((r) => ({ ...r, paving: 'slabs' as const })) } };
    held.set(id, v);
    return v;
}
const idAt = ([x, z]: XZ) => tileId(Math.floor(x / 250), Math.floor(-z / 250));
const ground = (x: number, z: number) => { const t = tileOf(idAt([x, z])); return t ? sampleGrid(t.t.terrain[0]!, x, z) : NaN; };

/** The region's towns with their tiles; Älmhult is ''. */
const TOWNS = new Map(['', ...townKeys(ROOT)].map((key) => [key, key ? townTileIds(ROOT, key) : almhultTileIds(ROOT)]));
/** A town's own file: Älmhult's are in town/, the others' in town/areas/<key>/. */
const ofTown = <T>(key: string, file: string) => json<T>(join(ROOT, 'town', key && `areas/${key}`, file))!;
/** Their names (`Diö`), by key. */
const NAMES = new Map(json<{ towns: { name: string }[] }>(join(ROOT, 'town/region.json'))!.towns.map((t) => [areaKey(t.name), t.name]));
const townOf = new Map([...TOWNS].flatMap(([key, ids]) => ids.map((id) => [id, key] as const)));

/** The places, by building, and the doors of those that have a front drawn (places/Shops.tsx), on the ground there. */
const inBuilding = Map.groupBy([...TOWNS.keys()].flatMap((key) => ofTown<{ places: TownPlace[] }>(key, 'places.gen.json').places).filter((p) => p.b && p.door), (p) => p.b!);
const fronts = (b: GenBuilding): XZ[] => drawnFronts(inBuilding.get(b.id) ?? [], [b]);

const made = (id: string) => { const { t, streets, hand } = tileOf(id)!; return workTile({ tile: t, streets, hand: [...hand], shops: t.buildings.flatMap(fronts), doors: t.buildings.flatMap((b) => (inBuilding.get(b.id) ?? []).map((p): XZ => [p.door!.x, p.door!.z])), gardens: true, edges: over?.[id] }); };
/** What in a tile's gardens can't be so: on its streets as auditTile has it, and by itself (gardenRules.ts). */
function auditGardens(id: string): Fault[] {
    const { t } = tileOf(id)!, parks = t.areas.filter((a) => a.kind === 'parking'), seenOnes = new Set(t.buildings.filter((b) => b.garden).map((b) => b.id)), work = made(id);
    const ways = (t.roads as Road[]).filter((e) => !e.h && !e.bridge && !e.tunnel).filter((e) => !DRIVE.has(e.kind)).map((e) => ({ pts: e.pts, half: e.width / 2 }));
    const near = new StreetSides(t, DRIVE);
    const open = (t.roads as Road[]).filter((e) => !e.h && !e.bridge && !e.tunnel), line = (e: Road) => ({ pts: e.pts, half: e.width / 2 });
    const trees = [...t.trees.map(([x, z, , hint]) => ({ x, z, mapped: !scattered(hint) })), ...work.gardens.flatMap((g) => g.things.filter((q) => q.kind === 'tree').map(({ x, z }) => ({ x, z, mapped: false })))];
    const inWays = treeFaults(id, trees, { drives: work.gardens.flatMap((g) => g.strips.map((s) => ({ ...s, of: g.id || (g.house?.id ?? '') }))), roads: open.filter((e) => DRIVE.has(e.kind)).map(line), paths: open.filter((e) => isPath(e, DRIVE)).map(line), bays: [...(tileOf(id)!.streets?.bays ?? []).filter((r) => !beforeGarage(r)), ...work.garageCars.map((c) => ({ w: 2.5, l: 5, at: [[c.x, c.z, c.yaw] as [number, number, number]] }))] });
    return [...inWays, ...auditTile(id, work).filter((f) => /garden|^the /.test(f.what) && /of [wr]\d/.test(f.what)), ...gardenFaults(id, {
        gardens: work.gardens, houses: t.buildings, barriers: t.barriers ?? [], bounds: t.bounds, ground: (x, z) => sampleGrid(t.terrain[0]!, x, z),
        yard: (x, z) => t.areas.some((a) => YARD.test(a.kind) && inRing(a.ring, x, z)),
        past: (x, z) => { const n = idAt([x, z]), l = n === id ? null : tileOf(n); return !!l && siteOf(l.t).onPaving(x, z); },
        parking: (x, z) => parks.some((a) => inRing(a.ring, x, z) && edgeDist(a.ring, x, z) > 0.2),
        walked: (x, z) => !!near.near([x - 1, z - 1, x + 1, z + 1]).into(x, z, -0.15) || ways.some((e) => lineDist(e.pts, x, z) < e.half - 0.15),
    })].map((f) => { const g = /([wr]\d+(?:~\d+)?)/.exec(f.what)?.[1]; return g && seenOnes.has(g) ? { ...f, what: `${f.what} (seen)` } : f; });
}
function auditTile(id: string, work = made(id), built?: Awaited<ReturnType<typeof builtBy>>): Fault[] {
    const { t, streets, hand } = tileOf(id)!, out: Fault[] = [];
    const r = new Raster(t.bounds.minX, t.bounds.minZ, t.bounds.maxX - t.bounds.minX);
    for (const p of [work.surface, work.structures]) if (p) r.lay({ position: p.attributes.position!.array, index: p.index! }, p.attributes.surf!.array, p.attributes.surf!.size);
    r.grow((x, z) => sampleGrid(t.terrain[0]!, x, z), (x, z) => work.cuts.some((c) => cutDist(c, x, z) < 0));
    const land = t.areas.filter((a) => BUILT_UP_LAND.has(a.kind)), builtUp = ([x, z]: XZ) => land.some((a) => inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)));
    const roads = t.roads as Road[], plan = new Plan(r, roads, t.buildings, (k) => DRIVE.has(k), builtUp, t.areas.filter((a) => a.kind === 'parking' || a.kind === 'bus_station'), (t.areas as (GenTile['areas'][0] & { level?: string; road?: string })[]).filter((a) => a.kind === 'paved' && a.level === 'road'));
    const walks = roads.filter((e) => !DRIVE.has(e.kind) && e.pts.length > 1 && stuffOf(e.surface) !== 'stone');
    const islands = t.areas.filter((a) => a.kind === 'verge' && (a as { kerb?: boolean }).kerb);
    out.push(...streetFaults(id, plan, SURF), ...scraps(id, plan, { garden: (x, z) => work.gardens.some((g) => g.strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + 0.3)), walk: (x, z) => walks.some((e) => lineDist(e.pts, x, z) < e.width / 2 + 0.25), island: (x, z) => islands.some((a) => inRing(a.ring, x, z)) }));

    const site = siteOf(t);
    // what stands where: the map's barriers, the gardens', the streets' things (not the hoops: they are the gates at a crossing)
    const paths = roads.filter((e) => !DRIVE.has(e.kind) && !e.h && !e.bridge && !e.tunnel);
    for (const b of t.barriers ?? []) if (b.kind !== 'guard_rail') out.push(...lineFaults(id, plan, t.rails, b.pts, `a ${b.kind} (${b.id})`), ...overPaths(id, t.bounds, paths, b.pts, `a ${b.kind} (${b.id})`));
    for (const g of work.gardens) {
        for (const f of g.fences) out.push(...lineFaults(id, plan, t.rails, f.pts, `the garden ${f.kind} of ${g.id}`));
        for (const s of g.strips) {
            if (g.strips.some((o) => o !== s && (Math.hypot(o.a[0] - s.b[0], o.a[1] - s.b[1]) < 0.05 || segDist(...s.b, o.a, o.b) < o.w / 2 + 0.2))) continue;   // it goes on round a bend, by the drive (beside it: two lanes of one) or by another door's path
            if (s.worn || site.onPaving(...s.b) || site.onRoad(...s.b, s.w / 2)) continue;   // (one with no street anywhere near wears out into the grass)
            if (s.over) continue;   // (its other half is the next tile's: overEdges.ts)
            // (the step before a door in a street side that is shut: seen.ts)
            if (s.laid && s.kind === 'path' && Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 1.1) { out.push({ kind: 'way-unsaid', tile: id, x: s.a[0], z: s.a[1], size: 1, what: g.strips.some((o) => o.kind === 'drive') ? `the garden of ${g.id} has no room for a path from the door to the drive` : `the garden of ${g.id} has no way in: neither path, drive nor opening` }); continue; }
            const gap = stripGap(r, s.a, s.b, s.w);
            if (gap !== null && gap > 0.4) out.push({ kind: 'drive-short', tile: id, x: s.b[0], z: s.b[1], size: gap, what: `the ${s.kind} of ${g.id} stops ${gap < 10 ? gap.toFixed(1) : 'over 10'} m short` });
        }
        for (const q of g.things) out.push(...thingFaults(id, plan, t.rails, [q.x, q.z], 0.5, `the ${q.kind} of ${g.id}`));
    }
    for (const q of streets?.things ?? []) if (q.k === 'shelter' || q.k === 'rack') out.push(...thingFaults(id, plan, t.rails, q.p, 0.7, `a ${q.k}`));
    for (const [x, z] of t.trees) out.push(...thingFaults(id, plan, t.rails, [x, z], 0.3, 'a tree'));

    // the buildings
    const at = (x: number, z: number) => { const y = ground(x, z); return Number.isNaN(y) ? sampleGrid(t.terrain[0]!, x, z) : y; };
    out.push(...overlapFaults(id, plan, t.buildings, (s) => DRIVEN.some((q) => s === SURFACE + q)));
    for (const b of t.buildings) {
        // (a hand-made one has its floor where it draws it: its doors and walls tell, madeRules.ts)
        if (!hand.has(b.id)) out.push(...standingFaults(id, b, at, SINK));
        if (!hand.has(b.id) && isHouse(b)) out.push(...windowsOf(id, b, site));
        if (!hand.has(b.id)) out.push(...buriedOf(id, b, at, work.gardens.some((g) => g.id === b.id && g.down)));
        if (!hand.has(b.id)) out.push(...doorOf(id, b, site, at, work.surface && { position: work.surface.attributes.position!.array, index: work.surface.index! }, t));
    }
    if (built) out.push(...madeFaults(id, work, plan, built));
    return out;
}

/** A tile's hand-made buildings and its own things, built as the client does. */
async function builtBy(shop: Workshop, id: string, work: ReturnType<typeof made>) {
    const { t, hand } = tileOf(id)!, dir = join(ROOT, 'town/tiles', id), grid = t.terrain[0]!, heightAt = (x: number, z: number) => sampleGrid(grid, x, z);
    const over = new Heights();
    for (const p of [work.surface, work.structures]) if (p) over.add({ position: p.attributes.position!.array, index: p.index! });
    const topAt = (x: number, z: number) => { const y = heightAt(x, z); return Math.max(y, over.top(x, z, y + OVER)); };
    const houses = new Map<GenBuilding, HandMade>();
    for (const b of t.buildings) if (hand.has(b.id)) houses.set(b, await shop.build(join(dir, 'buildings', b.id, 'building.tsx'), { gen: b, heightAt }));
    const file = join(dir, 'tile.tsx');
    const things = existsSync(file) ? (await shop.build(file, { tile: t, heightAt, topAt })).meshes : [];
    // the steps the client puts at doors that hang (world/handSteps.ts)
    const steps = new MeshBuilder(), site = siteOf(t), drawn = [...[...houses.values()].flatMap((h) => h.meshes), ...things], own = [...houses.keys()], bins = work.bins.map((q) => q.home);
    for (const h of houses.values()) for (const d of h.doors) stepsUp(steps, d, own, drawn, topAt, site, bins);
    const { vertices, indices } = steps.trimesh();
    return { houses, things, steps: { position: vertices, index: indices } };
}
/** What is wrong with a tile's hand-made buildings and its own things (madeRules.ts). */
function madeFaults(id: string, work: ReturnType<typeof made>, plan: Plan, { houses, things, steps }: Awaited<ReturnType<typeof builtBy>>): Fault[] {
    const { t, streets } = tileOf(id)!, mesh = (p: typeof work.surface) => p && { position: p.attributes.position!.array, index: p.index! };
    const ground = new Heights(), all = new Heights(), theirs = mesh(work.buildings);
    for (const p of [work.terrain, work.surface, work.structures]) { const m = mesh(p); if (m) ground.add(m); }
    for (const m of [...[...houses.values()].flatMap((h) => h.meshes), ...things, steps, ...(theirs ? [theirs] : [])]) all.add(m);
    const own = things.flatMap(piecesOf), low = met(own, ground);
    const onRoad = (p: XZ) => { const k = plan.r.at(...p); return k >= 0 && !plan.graded[k] && !plan.parking[k] && plan.deep(plan.road, k) && DRIVEN.some((s) => plan.r.shows[k] === SURFACE + s) ? `in ${plan.roads[plan.road[k]! - 1]!.name ?? 'a roadway'}` : undefined; };
    const stand: [string, ...XZ][] = [...t.trees.map(([x, z]): [string, ...XZ] => ['a tree', x, z]), ...t.props.filter((p) => !/crossing|bus_stop/.test(p.kind)).map((p): [string, ...XZ] => [`a ${p.kind}`, ...p.p]), ...(streets?.things ?? []).map((q): [string, ...XZ] => [`a ${q.k}`, ...q.p])];
    const before = (d: HandMade['doors'][0]) => stand.find(([, x, z]) => beforeDoor(d, x, z))?.[0] ?? (low.some((l) => l.some((p) => beforeDoor(d, ...p))) ? 'something the tile puts there' : undefined);
    return [
        ...[...houses].flatMap(([b, h]) => [...airFaults(id, b, h.meshes, ground), ...madeDoorFaults(id, b, h.doors, ground, all, before)]),
        ...hangFaults(id, [...[...houses.values()].flatMap((h) => h.meshes.flatMap(piecesOf)), ...own], theirs ? piecesOf(theirs) : [], ground, (p) => !!plan.graded[plan.r.at(...p)]),
        ...wayFaults(id, low, onRoad, t.buildings.filter((b) => !houses.has(b))),
    ];
}

/** The made-up windows of a home that a building against its wall cuts through, as drawn: none, unless one is drawn all the same. */
function windowsOf(id: string, b: GenBuilding, site: ReturnType<typeof siteOf>): Fault[] {
    const how = site.door(b), style = houseLook(b).style, f = buildingFacade(b, { ...how, style });
    if (!f) return [];
    // (the front door's bay has only the door, narrower than a window)
    const d = frontDoor(b, f), door = d && [-LEAF, 0, LEAF].map((a) => how.against(d.x + d.nz * a + d.nx * 0.12, d.z - d.nx * a + d.nz * 0.12)), whole = !!door && new Set(door).size === 1;
    const [p, q] = [b.footprint[f.doorEdge ?? -1], b.footprint[((f.doorEdge ?? -1) + 1) % b.footprint.length]], own = p && q && whole ? { edge: f.doorEdge!, at: Math.hypot(q[0] - p[0], q[1] - p[1]) * (f.doorAt ?? 0.5) } : undefined;
    return [...cutWindows(b.footprint, style, how.against, own, f.blind)].flatMap(([i, bays]) => bays.filter(([a0, a1]) => !f.bare?.get(i)?.some(([p, q]) => p === a0 && q === a1)).map(([a0, a1]) => {
        const [ax, az] = b.footprint[i]!, [bx, bz] = b.footprint[(i + 1) % b.footprint.length]!, t = (a0 + a1) / 2 / Math.hypot(bx - ax, bz - az);
        return { kind: 'window-cut' as const, tile: id, x: ax + (bx - ax) * t, z: az + (bz - az) * t, size: 1, what: `${called(b)}: a building through its ${f.doorEdge === i ? 'front door\'s bay' : 'window'}` };
    }));
}

/** The openings somebody saw whose foot is in the ground before them. */
function buriedOf(id: string, b: GenBuilding, at: (x: number, z: number) => number, down: boolean): Fault[] {
    return placeOpenings(NOWHERE, b).flatMap(({ wall, a, y, o }) => {
        // (a garage in the cellar with its drive down to it: ground/cellarDrive.ts)
        if (down && (o.kind === 'garage' || o.kind === 'gate') && (o.y ?? 0) < 0) return [];
        const [x, , z] = wall.w.at(a, 0, 0.15), deep = at(x, z) - b.base - y;
        return deep > 0.03 ? [{ kind: 'opening-buried' as const, tile: id, x, z, size: deep, what: `${called(b)}: its ${o.kind ?? 'window'} stands ${deep.toFixed(2)} m in the ground` }] : [];
    });
}

/** Is there a path right by (x, z)? A door that opens on one is where it should be, whichever way the street lies. */
const walked = (t: GenTile, [x, z]: XZ) => t.roads.some((r) => !DRIVE.has(r.kind) && r.pts.length > 1 && lineDist(r.pts, x, z) < r.width / 2 + 3);
/** The front door of a generated building where the client draws it (world/tileWork.ts), and what is before it. */
function doorOf(id: string, b: GenBuilding, site: ReturnType<typeof siteOf>, at: (x: number, z: number) => number, street: { position: ArrayLike<number>; index: ArrayLike<number> } | null, t: GenTile): Fault[] {
    const { cx, cz } = b.obb, near = site.near(cx, cz, 45), how = site.door(b), house = isHouse(b);
    const facade = (at: Partial<typeof how>) => buildingFacade(b, { ...how, ...at, ...(house ? { style: houseLook(b).style } : {}) }), f = facade({});
    if (!f || b.area < 45 || /shed|garage|carport|roof|hut|greenhouse|silo|tank|barn|farm_auxiliary|transformer|service/.test(b.kind)) return [];
    const d = frontDoor(b, f);
    if (!d) return doorFaults(id, b, [cx, cz], null, { sill: 0, before: 0 });
    if (fronts(b).some((p) => Math.hypot(p[0] - d.x, p[1] - d.z) < FRONT)) return [];
    const out = (m: number): XZ => [d.x + d.nx * m, d.z + d.nz * m], [x, z] = out(0.5), sill = b.base + (house ? f.doorY ?? SILL : 0);
    let before = at(x, z);
    // steps, if it has any: the house's own, as drawn
    if (sill - before > 0.4) {
        const solid = new MeshBuilder();
        addBuilding(new MeshBuilder(), b, { ...how, details: { solid, site: how } });
        const { vertices, indices } = solid.trimesh();
        before = Math.max(before, topOf({ position: vertices, index: indices }, x, z, sill + 0.1));
        if (street) before = Math.max(before, topOf(street, x, z, sill + 0.1));
    }
    const [wx, wz] = out(1), fence = (t.barriers ?? []).find((q) => lineDist(q.pts, wx, wz) < 0.8);
    const wall = near.inHouse(...out(0.8), b.id) ? 'another building' : fence ? `a ${fence.kind}` : near.onRoad(...out(0.6), 0, false) ? 'a roadway' : undefined;
    // where the door was seen in life is no fault (looks.ts); else it looks to the street the house does (`how`: a corner's door has another nearer); where the land falls to that one it is on the level side, as it was made to be
    const seen = b.front !== undefined || !!b.openings || walked(t, out(1.5)), flat = facade({ groundAt: undefined }), e = flat && frontDoor(b, flat), turned = !!e && Math.hypot(e.x - d.x, e.z - d.z) > 1;
    return doorFaults(id, b, [cx, cz], d, { sill, before, street: seen || turned ? undefined : how.street, wall });
}

/** The middle of town, as issue #891 has it. */
const CENTRUM = new Set(['+0_+0', '+1_+0', '+0_+1', '+1_+1', '+0_-1', '+0_-2', '+1_+2']);
/** The town a tile lies in, or the part of Älmhult, as near issue #891's table as straight lines get (it gives only how many tiles and buildings each has). */
export function partOf(id: string): string {
    const town = townOf.get(id);
    if (town) return NAMES.get(town) ?? town;
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    if (CENTRUM.has(id)) return 'Centrum';
    if (Math.abs(tx) <= 2 && ty >= -1 && ty <= 2) return 'Runt centrum';
    if (ty > 8) return 'Längst i norr';
    if (tx >= 4 && ty <= 3) return 'Öster, Haganäs';
    if (tx <= -2) return ty >= -4 ? 'Väster' : 'Sydväst';
    return ty > 0 ? 'Norr' : 'Söder';
}

/** The homes of these tiles with what is known of each. A home cut out of a row (`<id>~2`) is known by the row's line. */
const homesOf = (ids: readonly string[]): Home[] => ids.flatMap((tile) => {
    const { t, hand, looks } = tileOf(tile)!;
    return t.buildings.filter(isVilla).map((b) => {
        const id = b.id.split('~')[0]!, l = looks?.[id];
        return { id: b.id, tile, x: b.obb.cx, z: b.obb.cz, address: b.address, hand: hand.has(id), line: !!l, openings: !!b.openings, garden: !!b.garden };
    });
});
function printStreets(list: readonly StreetLeft[], top: number) {
    const sum = (k: 'homes' | 'left' | 'line' | 'openings' | 'garden' | 'hand') => list.reduce((s, o) => s + o[k], 0);
    console.log(`${sum('left')} of ${sum('homes')} homes on ${list.length} streets are made up; ${list.filter((o) => !o.left).length} streets have none left\n`);
    console.log('| Street | Made up | Homes | With a line | Openings seen | Garden seen | Hand-made | Tiles (made up) | Where |\n|---|--:|--:|--:|--:|--:|--:|---|---|');
    for (const o of top ? list.slice(0, top) : list) {
        const { x, z, from } = o.at, d = Math.hypot(from[0] - x, from[1] - z) || 1, out: XZ = [(from[0] - x) / d, (from[1] - z) / d];
        console.log(`| ${o.street} | ${o.left} | ${o.homes} | ${o.line} | ${o.openings} | ${o.garden} | ${o.hand} | ${o.tiles.map(([t, n]) => `${t} (${n})`).join(', ')} | \`${posOf(from[0] - out[0] * 10, from[1] - out[1] * 10, out)}\` |`);
    }
    console.log(`| **All** | ${sum('left')} | ${sum('homes')} | ${sum('line')} | ${sum('openings')} | ${sum('garden')} | ${sum('hand')} | | |`);
}

/** Prints how alike neighbours are: Älmhult's homes with a line, by what it says, and those without, by what they got. */
function printAlike(ids: readonly string[]) {
    const seen: Alike[] = [], made: Alike[] = [];
    for (const id of ids) {
        const { t, hand, looks } = tileOf(id)!;
        for (const b of t.buildings) {
            if (!isVilla(b) || hand.has(b.id)) continue;
            const l = looks?.[b.id.split('~')[0]!], k = houseLook(b), at = { x: b.obb.cx, z: b.obb.cz, row: b.row };
            if (l) seen.push({ ...at, traits: { roof: l.roof && family(l.roof, true), wall: l.wall && family(l.wall), make: l.walls, porch: l.porch, windows: l.windows, garage: l.garage === undefined ? undefined : l.garage ? 'yes' : 'no', ...(b.garden && gardenTraits(b.garden)) } });
            else if (!b.row) made.push({ ...at, traits: { roof: family(`#${k.roof.getHexString()}`, true), wall: family(`#${k.wall.getHexString()}`), make: b.walls, porch: b.porch, windows: b.windows, garage: b.garageDoor ? 'yes' : 'no', ...yardTraits(b) } });
        }
    }
    const pc = (v: number) => `${Math.round(v * 100)} %`, [a, b] = [alike(seen), alike(made)];
    console.log(`${seen.length} homes seen, ${made.length} made up (without rows). The same as a neighbour, and what chance alone gives:\n`);
    console.log('| Trait | Seen | (pairs) | by chance | Made up | by chance | Seen: what they have | Made up: what they have |\n|---|--:|--:|--:|--:|--:|---|---|');
    TRAITS.forEach((k, i) => { const [s, m] = [a[i]!, b[i]!], list = (c: typeof s) => c.shares.slice(0, 5).map(([n, p]) => `${n} ${pc(p)}`).join(', '); console.log(`| ${k} | ${pc(s.same)} | ${s.pairs} | ${pc(s.chance)} | ${pc(m.same)} | ${pc(m.chance)} | ${list(s)} | ${list(m)} |`); });
}

/** What goes by the whole town's streets, and houses that look the same. */
function townFaults(ids: readonly string[], edges: readonly Edge[], faults: Fault[], comes: ReadonlyMap<string, readonly XZ[]>) {
    const near = <T>(id: string, f: (t: GenTile, streets?: StreetData) => T[]): T[] => { const [x, y] = id.split('_').map(Number) as [number, number]; return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => { const t = tileOf(tileId(x + i, y + j)); return t ? f(t.t, t.streets) : []; })); };
    const graded = ids.flatMap((id) => tileOf(id)!.t.roads as Road[]).filter((e) => (e.h || e.tunnel) && !e.bridge && e.pts.length > 1);
    const goal = ([x, z]: XZ) => Math.min(Infinity, ...near(idAt([x, z]), (t, streets) => [
        // (a home's path or drive begins there, or the tile has something of its own: a turntable)
        ...(comes.get(t.id) ?? []).map((p) => Math.hypot(p[0] - x, p[1] - z)),
        // (a car park the map has not, but whose bays are painted)
        ...(streets?.bays ?? []).flatMap((r) => r.at.map(([a, b]) => Math.max(0, Math.hypot(a - x, b - z) - 3))),
        ...t.buildings.filter((b) => Math.abs(b.obb.cx - x) < 80 && Math.abs(b.obb.cz - z) < 80).map((b) => outsideDist(b.footprint, x, z)),
        ...t.props.filter((o) => o.kind === 'bench' && Math.hypot(o.p[0] - x, o.p[1] - z) < BY_BENCH).map(() => 0),
        ...t.areas.filter((a) => /^(parking|bus_station|paved|platform|pitch|water|sand|cemetery|railway)$/.test(a.kind)).map((a) => outsideDist(a.ring, x, z)),
    ]));
    const wild = ([x, z]: XZ) => !!tileOf(idAt([x, z]))?.t.areas.some((a) => /^(forest|farmland)$/.test(a.kind) && (inRing(a.ring, x, z) || edgeDist(a.ring, x, z) < 10));
    const land = (p: XZ, id = idAt(p)) => !!tileOf(id)?.t.areas.some((a) => BUILT_UP_LAND.has(a.kind) && inRing(a.ring, ...p) && !a.holes?.some((h) => inRing(h, ...p)));
    const paved = (e: Edge) => e.drivable && !!streetEdges(e, onBuiltUp(e.pts, land)).pave;
    faults.push(...cutPavements(ids.flatMap((tile) => (tileOf(tile)!.t.roads as Road[]).filter((r) => DRIVE.has(r.kind) && r.pts.length > 1).map((r) => ({ tile, r, land: onBuiltUp(r.pts, (p) => land(p, tile)) }))), idAt));
    /** An end the tile's drawing leads on, lets wear out into the grass, or leaves out (protocol pathsOn.ts). */
    const led = (e: Edge, [x, z]: XZ) => e.kind === 'steps' && !tileOf(idAt([x, z]))?.t.roads.some((r) => r.edge === e.id) || ((tileOf(idAt([x, z]))?.t.roads as Road[] | undefined)?.some((r) => r.edge === e.id && ([0, 1] as const).some((k) => r.worn?.[k] && Math.hypot(r.pts.at(-k)![0] - x, r.pts.at(-k)![1] - z) < 0.05) || r.edge === e.id && r.pts.some((p, i) => i > 0 && i < r.pts.length - 1 && Math.hypot(p[0] - x, p[1] - z) < 0.05)) ?? false);
    /** A works' or a shop's land, or where the map of the town is cut off: the road goes on out of it. */
    const yard = ([x, z]: XZ) => [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].some(([a, b]) => !tileOf(idAt([x + a!, z + b!]))) || !!tileOf(idAt([x, z]))?.t.areas.some((a) => YARD.test(a.kind) && inRing(a.ring, x, z));
    const heights = new Set(ids.flatMap((id) => (tileOf(id)!.t.roads as Road[]).filter((e) => e.h).map((e) => e.edge)));
    const flat = edges.map((e) => (heights.has(e.id) ? { ...e, h: [0] } : e));
    faults.push(...surfaceFlips(edges, idAt), ...hollows(flat, graded, ground, idAt), ...endFaults(edges, { led, yard, goal, wild, known: (p) => !!tileOf(idAt(p)), paved }, idAt));

    // houses that look the same (a tile's edge is none to the eye: with the tiles round them)
    const homes = [...new Set(ids.flatMap((id) => { const [x, y] = id.split('_').map(Number) as [number, number]; return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => tileId(x + i, y + j))); }))].flatMap((tile) => {
        const t = tileOf(tile);
        return t ? t.t.buildings.filter((b) => isHouse(b) && !t.hand.has(b.id)).map((b) => ({ id: b.id, tile, x: b.obb.cx, z: b.obb.cz, b, seen: !!t.looks?.[b.id.split('~')[0]!] })) : [];
    });
    faults.push(...twins(homes, NEIGHBOURS, (a, b) => nearCopy(a.b, b.b), (a, b) => meantAlike({ row: a.b.row, seen: a.seen }, { row: b.b.row, seen: b.seen })));
}

async function main() {
    const wanted = process.argv.slice(2).filter((a) => /^[+-]\d+_[+-]\d+$/.test(a)), only = opt('kind'), town = opt('town');
    const key = town === undefined ? undefined : areaKey(town) === 'almhult' ? '' : areaKey(town);
    if (key !== undefined && !TOWNS.has(key)) { console.error(`audit:town: --town is one of almhult, ${[...TOWNS.keys()].filter(Boolean).join(', ')}`); process.exit(1); }
    const ids = wanted.length ? wanted : key !== undefined ? TOWNS.get(key)! : (flag('streets') || flag('alike')) ? TOWNS.get('')! : [...TOWNS.values()].flat();
    const its = [...Map.groupBy(ids, (id) => townOf.get(id) ?? '')], edgesOf = (k: string) => ofTown<{ edges: Edge[] }>(k, 'roads.gen.json').edges;
    const missing = ids.filter((id) => !tileOf(id));
    if (missing.length) { console.error(`audit:town: no tile ${missing.join(', ')}`); process.exit(1); }
    if (only && !(only in KINDS)) { console.error(`audit:town: --kind is one of ${Object.keys(KINDS).join(', ')}`); process.exit(1); }
    if (flag('streets')) {
        const list = its.flatMap(([k, list]) => streetsLeft(homesOf(list), edgesOf(k))), file = opt('json');
        printStreets(list, Number(opt('top') ?? 0));
        if (file) writeFileSync(file, JSON.stringify(list, null, 1));
        return;
    }
    if (flag('alike')) return printAlike(ids);
    const mine = new Set(ids);
    const gardensOnly = flag('gardens'), faults: Fault[] = [], shop = gardensOnly ? null : await openWorkshop();
    /** where the homes' ways end, and what the tiles have put on the ground */
    const comes = new Map<string, XZ[]>();
    for (const id of ids) {
        if (!shop) faults.push(...auditGardens(id));
        else {
            const work = made(id), built = await builtBy(shop, id, work);
            faults.push(...auditTile(id, work, built));
            comes.set(id, [...work.gardens.flatMap((g) => g.strips.flatMap((s) => [s.a, s.b])), ...built.things.flatMap(piecesOf).map((p): XZ => [p.at[0]!, p.at[2]!])]);
        }
        process.stderr.write('.');
    }
    await shop?.close();
    process.stderr.write('\n');

    if (!gardensOnly) for (const [k, list] of its) {
        // (a town's roads go on into the next one's tiles, where they are cut off: what lies there is that one's to tell)
        const found: Fault[] = [];
        townFaults(list, pavementsOn(k, edgesOf(k), DRIVE), found, comes);
        faults.push(...found.filter((f) => (townOf.get(f.tile) ?? '') === k));
    }

    const list = joined(faults.filter((f) => mine.has(f.tile) && !isRight(f) && (!only || f.kind === only)), 1).map((f) => {
        const [tile, x, z] = [tileOf(f.tile)!.t, f.x, f.z], site = siteOf(tile).near(x, z, 70), from = site.street(x, z);
        const d = from ? Math.hypot(from[0] - x, from[1] - z) : 60;
        return { ...f, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, size: Math.round(f.size * 10) / 10, score: Math.round(seen(f, d) * 10) / 10, part: partOf(f.tile), pos: posOf(x, z, f.out ?? (from && d > 1 ? [(from[0] - x) / d, (from[1] - z) / d] : undefined)) };
    }).sort((a, b) => b.score - a.score || a.tile.localeCompare(b.tile) || a.x - b.x || a.z - b.z);

    const parts = [...new Set(ids.map(partOf))], kinds = (Object.keys(KINDS) as Kind[]).filter((k) => !only || k === only);
    const n = (k: Kind, p?: string) => list.filter((f) => f.kind === k && (!p || f.part === p)).length;
    console.log(`${list.length} faults in ${ids.length} tiles (and ${RIGHT.length} places looked at and right as they are: auditRight.ts)\n`);
    console.log(`| Kind | What | All | ${parts.join(' | ')} |\n|---|---|--:|${parts.map(() => '--:').join('|')}|`);
    for (const k of kinds) if (n(k)) console.log(`| ${k} | ${KINDS[k].what} | ${n(k)} | ${parts.map((p) => n(k, p)).join(' | ')} |`);
    const top = Number(opt('top') ?? 30), spots = places(list);
    console.log(`\n| | Seen | Kind | Tile | Where | What |\n|--:|--:|---|---|---|---|`);
    (top ? spots.slice(0, top) : spots).forEach(([f, ...more], i) => {
        const also = [...new Set(more.map((o) => o.kind))].filter((k) => k !== f!.kind);
        console.log(`| ${i + 1} | ${f!.score} | ${f!.kind} | ${f!.tile} | \`${f!.pos}\` | ${f!.what}${also.length ? ` (also ${also.join(', ')})` : ''} |`);
    });
    const file = opt('json');
    if (file) writeFileSync(file, JSON.stringify(list, null, 1));
}
if (import.meta.main ?? process.argv[1] === import.meta.filename) await main();
