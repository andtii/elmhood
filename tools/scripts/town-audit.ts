// `pnpm audit:town [tile...]`: finds what looks wrong in the town by itself (townRules.ts has the rules): grass in the
// roadways, fences on the tracks, buildings over or under the ground, doors into the air, paths that end in nothing.
// It makes each tile as the client does (world/tileWork.ts: its ground, gardens and houses) and looks at that and at the
// tile's data; a list to work from, not a gate. Reads only what is committed, writes nothing but what is asked for.
//
//   pnpm audit:town                       all of Älmhult: the count per kind and part of town, and the 30 worst places
//   pnpm audit:town +0_+0 -1_+0           those tiles
//   pnpm audit:town --streets             instead: which homes nobody has looked at in life yet, street by street (streetsLeft.ts)
//   pnpm audit:town --alike               instead: how alike neighbours are, those seen in life and those made up (alike.ts)
//   pnpm audit:town --gardens             instead: what in the gardens can't be so (gardenRules.ts); those a line in looks.ts lays out are marked "seen"
//   pnpm audit:town --kind on-track       one kind (its name is in townRules.ts, KINDS)
//   --top <n>   so many places (0: all)   --json <file>   every one of them, as JSON
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { MeshBuilder, NEIGHBOURS, addBuilding, applyLooks, buildingFacade, cutWindows, facadeStyle, frontDoor, houseLook, isHouse, isVilla, nearCopy, openingsFit, placeOpenings, refineBuildings, splitRows, trolleySheds, type GenBuilding, type GenTile, type HouseLooks } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { sampleGrid } from '../../packages/protocol/src/gridHeight.ts';
import { BUILT_UP_LAND, streetEdges } from '../../packages/protocol/src/frontage.ts';
import { StreetSides, barriersOff } from '../../packages/protocol/src/barriersOff.ts';
import { pavementsOf, pavementsOn } from '../../packages/protocol/src/pavements.ts';
import { villaFronts } from '../../packages/protocol/src/villaFronts.ts';
import { BY_BENCH, pathsOn } from '../../packages/protocol/src/pathsOn.ts';
import { edgeDist, lineDist, outsideDist, segDist } from '../../packages/protocol/src/segment.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { SURF, cutDist } from '../../apps/client/src/world/ground/surf.ts';
import type { StreetData } from '../../apps/client/src/world/ground/streetPaint.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { FRONT, workTile } from '../../apps/client/src/world/tileWork.ts';
import { almhultTileIds } from '../pipeline/src/town-tiles.ts';
import { flag, opt } from './args.ts';
import { gardenFaults } from './gardenRules.ts';
import { TRAITS, alike, family, gardenTraits, yardTraits, type Alike } from './alike.ts';
import { streetsLeft, type Home, type StreetLeft } from './streetsLeft.ts';
import { housesWithPlaces } from './midblocks.ts';
import { KINDS, Plan, Raster, SURFACE, called, doorFaults, endFaults, hollows, joined, lineFaults, overPaths, overlapFaults, places, posOf, scraps, seen, standingFaults, streetFaults, stripGap, surfaceFlips, thingFaults, topOf, twins, type Edge, type Fault, type Kind, type Road } from './townRules.ts';

const ROOT = resolve(import.meta.dirname, '../..'), TILES = join(ROOT, 'town/tiles'), load = createRequire(import.meta.url);
const json = <T>(f: string): T | undefined => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined);
/** How far below its lowest ground a generated building's walls go (town-kit's massing.ts). */
const SINK = 0.6;
/** (for walls that are only measured) */
const NOWHERE = null as unknown as MeshBuilder;
/** The shader's front door on a house stands this high over the floor, where it wasn't seen to stand (`doorY`: town-kit's house-details.ts). */
const SILL = 0.3;

type Tile = { t: GenTile; streets?: StreetData; hand: Set<string>; looks?: HouseLooks };
const held = new Map<string, Tile | null>();
/** A tile as the client loads it (world/tileIndex.ts), but for its lakes and its author's clearings and benches. */
function tileOf(id: string): Tile | null {
    let v = held.get(id);
    if (v !== undefined) return v;
    const dir = join(TILES, id), gen = json<GenTile>(join(dir, 'tile.gen.json'));
    if (gen) {
        const hand = new Set(gen.buildings.filter((b) => existsSync(join(dir, 'buildings', b.id, 'building.tsx'))).map((b) => b.id));
        const looks = existsSync(join(dir, 'looks.ts')) ? (load(join(dir, 'looks.ts')) as { looks: HouseLooks }).looks : undefined;
        const taken = housesWithPlaces(ROOT, [], gen.tx, gen.ty), homes = splitRows(applyLooks(gen.buildings, looks, gen.terrain[0]), (b) => hand.has(b) || taken.has(b));
        const paved = villaFronts(pavementsOf('', { ...gen, buildings: homes }, DRIVE), (b) => isVilla(b) && !hand.has(b.id) && !taken.has(b.id));
        // every pavement of slabs here: by that the rules tell what one walks on from what one drives on
        const t = { ...paved, roads: paved.roads.map((r) => ({ ...r, paving: 'slabs' as const })) };
        const roads = pathsOn(t, DRIVE);
        v = { t: { ...t, roads, ...(t.barriers ? { barriers: barriersOff({ ...t, roads }, DRIVE) } : {}), buildings: openingsFit(refineBuildings(trolleySheds(t.buildings, t.areas), (b) => hand.has(b)), t.terrain[0]!) }, streets: json(join(dir, 'streets.gen.json')), hand, looks };
    } else v = null;
    held.set(id, v);
    return v;
}
const idAt = ([x, z]: XZ) => tileId(Math.floor(x / 250), Math.floor(-z / 250));
const ground = (x: number, z: number) => { const t = tileOf(idAt([x, z])); return t ? sampleGrid(t.t.terrain[0]!, x, z) : NaN; };

/** The shops' own doors, by building: their fronts (places/Shops.tsx) have one on the ground there. */
const shops = Map.groupBy(json<{ places: { b?: string; door?: { x: number; z: number } }[] }>(join(ROOT, 'town/places.gen.json'))!.places.filter((p) => p.b && p.door), (p) => p.b!);
const fronts = (b: string): XZ[] => (shops.get(b) ?? []).map((p) => [p.door!.x, p.door!.z]);

const made = (id: string) => { const { t, streets, hand } = tileOf(id)!; return workTile({ tile: t, streets, hand: [...hand], shops: t.buildings.flatMap((b) => fronts(b.id)), gardens: true }); };
/** What in a tile's gardens can't be so: on its streets as auditTile has it, and by itself (gardenRules.ts). */
function auditGardens(id: string): Fault[] {
    const { t } = tileOf(id)!, parks = t.areas.filter((a) => a.kind === 'parking'), seenOnes = new Set(t.buildings.filter((b) => b.garden).map((b) => b.id)), work = made(id);
    const ways = (t.roads as Road[]).filter((e) => !e.h && !e.bridge && !e.tunnel).filter((e) => !DRIVE.has(e.kind)).map((e) => ({ pts: e.pts, half: e.width / 2 }));
    const near = new StreetSides(t, DRIVE);
    return [...auditTile(id, work).filter((f) => /garden|^the /.test(f.what) && /of [wr]\d/.test(f.what)), ...gardenFaults(id, {
        gardens: work.gardens, houses: t.buildings, barriers: t.barriers ?? [], bounds: t.bounds, ground: (x, z) => sampleGrid(t.terrain[0]!, x, z),
        parking: (x, z) => parks.some((a) => inRing(a.ring, x, z) && edgeDist(a.ring, x, z) > 0.2),
        walked: (x, z) => !!near.near([x - 1, z - 1, x + 1, z + 1]).into(x, z, -0.15) || ways.some((e) => lineDist(e.pts, x, z) < e.half - 0.15),
    })].map((f) => { const g = /([wr]\d+(?:~\d+)?)/.exec(f.what)?.[1]; return g && seenOnes.has(g) ? { ...f, what: `${f.what} (seen)` } : f; });
}
function auditTile(id: string, work = made(id)): Fault[] {
    const { t, streets, hand } = tileOf(id)!, out: Fault[] = [];
    const r = new Raster(t.bounds.minX, t.bounds.minZ, t.bounds.maxX - t.bounds.minX);
    for (const p of [work.surface, work.structures]) if (p) r.lay({ position: p.attributes.position!.array, index: p.index! }, p.attributes.surf!.array, p.attributes.surf!.size);
    r.grow((x, z) => sampleGrid(t.terrain[0]!, x, z), (x, z) => work.cuts.some((c) => cutDist(c, x, z) < 0));
    const land = t.areas.filter((a) => BUILT_UP_LAND.has(a.kind)), builtUp = ([x, z]: XZ) => land.some((a) => inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)));
    const roads = t.roads as Road[], plan = new Plan(r, roads, t.buildings, (k) => DRIVE.has(k), builtUp, t.areas.filter((a) => a.kind === 'parking' || a.kind === 'bus_station'), (t.areas as (GenTile['areas'][0] & { level?: string; road?: string })[]).filter((a) => a.kind === 'paved' && a.level === 'road'));
    out.push(...streetFaults(id, plan, SURF), ...scraps(id, plan, (x, z) => work.gardens.some((g) => g.strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + 0.3))));

    const site = siteOf(t);
    // what stands where: the map's barriers, the gardens', the streets' things (not the hoops: they are the gates at a crossing)
    const paths = roads.filter((e) => !DRIVE.has(e.kind) && !e.h && !e.bridge && !e.tunnel);
    for (const b of t.barriers ?? []) if (b.kind !== 'guard_rail') out.push(...lineFaults(id, plan, t.rails, b.pts, `a ${b.kind} (${b.id})`), ...overPaths(id, t.bounds, paths, b.pts, `a ${b.kind} (${b.id})`));
    for (const g of work.gardens) {
        for (const f of g.fences) out.push(...lineFaults(id, plan, t.rails, f.pts, `the garden ${f.kind} of ${g.id}`));
        for (const s of g.strips) {
            if (g.strips.some((o) => o !== s && (Math.hypot(o.a[0] - s.b[0], o.a[1] - s.b[1]) < 0.05 || o.kind === 'drive' && segDist(...s.b, o.a, o.b) < o.w / 2 + 0.2))) continue;   // it goes on round a bend, or by the drive (beside it: two lanes of one)
            if (site.onPaving(...s.b)) continue;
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
    out.push(...overlapFaults(id, plan, t.buildings, (s) => [SURF.asphalt, SURF.gravel, SURF.setts].some((q) => s === SURFACE + q)));
    for (const b of t.buildings) {
        out.push(...standingFaults(id, b, at, SINK));
        if (!hand.has(b.id) && isHouse(b)) out.push(...windowsOf(id, b, site));
        if (!hand.has(b.id)) out.push(...buriedOf(id, b, at));
        if (!hand.has(b.id)) out.push(...doorOf(id, b, site, at, work.surface && { position: work.surface.attributes.position!.array, index: work.surface.index! }, t));
    }
    return out;
}

/** The made-up windows of a home that a building against its wall cuts through, as drawn: none, unless one is drawn all the same. */
function windowsOf(id: string, b: GenBuilding, site: ReturnType<typeof siteOf>): Fault[] {
    const how = site.door(b), style = houseLook(b).style, f = buildingFacade(b, { ...how, style });
    if (!f) return [];
    return [...cutWindows(b.footprint, style, how.against, undefined, f.blind)].flatMap(([i, bays]) => bays.filter(([a0, a1]) => !f.bare?.get(i)?.some(([p, q]) => p === a0 && q === a1)).map(([a0, a1]) => {
        const [ax, az] = b.footprint[i]!, [bx, bz] = b.footprint[(i + 1) % b.footprint.length]!, t = (a0 + a1) / 2 / Math.hypot(bx - ax, bz - az);
        return { kind: 'window-cut' as const, tile: id, x: ax + (bx - ax) * t, z: az + (bz - az) * t, size: 1, what: `${called(b)}: a building through its ${f.doorEdge === i ? 'front door\'s bay' : 'window'}` };
    }));
}

/** The openings somebody saw whose foot is in the ground before them. */
function buriedOf(id: string, b: GenBuilding, at: (x: number, z: number) => number): Fault[] {
    return placeOpenings(NOWHERE, b).flatMap(({ wall, a, y, o }) => {
        const [x, , z] = wall.w.at(a, 0, 0.15), deep = at(x, z) - b.base - y;
        return deep > 0.03 ? [{ kind: 'opening-buried' as const, tile: id, x, z, size: deep, what: `${called(b)}: its ${o.kind ?? 'window'} stands ${deep.toFixed(2)} m in the ground` }] : [];
    });
}

/** The front door of a generated building where the client draws it (world/tileWork.ts), and what is before it. */
function doorOf(id: string, b: GenBuilding, site: ReturnType<typeof siteOf>, at: (x: number, z: number) => number, street: { position: ArrayLike<number>; index: ArrayLike<number> } | null, t: GenTile): Fault[] {
    const { cx, cz } = b.obb, near = site.near(cx, cz, 45), how = site.door(b), house = isHouse(b);
    const f = buildingFacade(b, { ...how, ...(house ? { style: houseLook(b).style } : {}) });
    if (!f || b.area < 45 || /shed|garage|carport|roof|hut|greenhouse|silo|tank|barn|farm_auxiliary|transformer|service/.test(b.kind)) return [];
    const d = frontDoor(b, f);
    if (!d) return doorFaults(id, b, [cx, cz], null, { sill: 0, before: 0 });
    if (fronts(b.id).some((p) => Math.hypot(p[0] - d.x, p[1] - d.z) < FRONT)) return [];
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
    return doorFaults(id, b, [cx, cz], d, { sill, before, street: site.street(d.x, d.z), wall });
}

/** The middle of town, as issue #891 has it. */
const CENTRUM = new Set(['+0_+0', '+1_+0', '+0_+1', '+1_+1', '+0_-1', '+0_-2', '+1_+2']);
/** The part of town a tile lies in, as near issue #891's table as straight lines get (it gives only how many tiles and buildings each has). */
export function partOf(id: string): string {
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
function townFaults(ids: readonly string[], edges: readonly Edge[], faults: Fault[]) {
    const near = <T>(id: string, f: (t: GenTile) => T[]): T[] => { const [x, y] = id.split('_').map(Number) as [number, number]; return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => { const t = tileOf(tileId(x + i, y + j)); return t ? f(t.t) : []; })); };
    const graded = ids.flatMap((id) => tileOf(id)!.t.roads as Road[]).filter((e) => (e.h || e.tunnel) && !e.bridge && e.pts.length > 1);
    const goal = ([x, z]: XZ) => Math.min(Infinity, ...near(idAt([x, z]), (t) => [
        ...t.buildings.filter((b) => Math.abs(b.obb.cx - x) < 80 && Math.abs(b.obb.cz - z) < 80).map((b) => outsideDist(b.footprint, x, z)),
        ...t.props.filter((o) => o.kind === 'bench' && Math.hypot(o.p[0] - x, o.p[1] - z) < BY_BENCH).map(() => 0),
        ...t.areas.filter((a) => /^(parking|bus_station|paved|platform|pitch|water|sand|cemetery|railway)$/.test(a.kind)).map((a) => outsideDist(a.ring, x, z)),
    ]));
    const wild = ([x, z]: XZ) => !!tileOf(idAt([x, z]))?.t.areas.some((a) => /^(forest|farmland)$/.test(a.kind) && (inRing(a.ring, x, z) || edgeDist(a.ring, x, z) < 10));
    const paved = (e: Edge) => { const t = tileOf(idAt(e.pts[0]!))?.t; return e.drivable && !!t && !!streetEdges(e, t.areas.some((a) => BUILT_UP_LAND.has(a.kind) && inRing(a.ring, ...e.pts[0]!))).pave; };
    /** An end the tile's drawing leads on, or lets wear out into the grass (protocol pathsOn.ts). */
    const led = (e: Edge, [x, z]: XZ) => (tileOf(idAt([x, z]))?.t.roads as Road[] | undefined)?.some((r) => r.edge === e.id && ([0, 1] as const).some((k) => r.worn?.[k] && Math.hypot(r.pts.at(-k)![0] - x, r.pts.at(-k)![1] - z) < 0.05) || r.edge === e.id && r.pts.some((p, i) => i > 0 && i < r.pts.length - 1 && Math.hypot(p[0] - x, p[1] - z) < 0.05)) ?? false;
    /** A works' or a shop's land, or where the map of the town is cut off: the road goes on out of it. */
    const yard = ([x, z]: XZ) => [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].some(([a, b]) => !tileOf(idAt([x + a!, z + b!]))) || !!tileOf(idAt([x, z]))?.t.areas.some((a) => /^(industrial|commercial)$/.test(a.kind) && inRing(a.ring, x, z));
    const heights = new Set(ids.flatMap((id) => (tileOf(id)!.t.roads as Road[]).filter((e) => e.h).map((e) => e.edge)));
    const flat = edges.map((e) => (heights.has(e.id) ? { ...e, h: [0] } : e));
    faults.push(...surfaceFlips(edges, idAt), ...hollows(flat, graded, ground, idAt), ...endFaults(edges, { led, yard, goal, wild, known: (p) => !!tileOf(idAt(p)), paved }, idAt));

    // houses that look the same (a tile's edge is none to the eye: with the tiles round them)
    const homes = [...new Set(ids.flatMap((id) => { const [x, y] = id.split('_').map(Number) as [number, number]; return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => tileId(x + i, y + j))); }))].flatMap((tile) => {
        const t = tileOf(tile);
        return t ? t.t.buildings.filter((b) => isHouse(b) && !t.hand.has(b.id)).map((b) => ({ id: b.id, tile, x: b.obb.cx, z: b.obb.cz, b })) : [];
    });
    faults.push(...twins(homes, NEIGHBOURS, (a, b) => nearCopy(a.b, b.b), (a, b) => (!!a.b.row && a.b.row === b.b.row)));
}

function main() {
    const wanted = process.argv.slice(2).filter((a) => /^[+-]\d+_[+-]\d+$/.test(a)), ids = wanted.length ? wanted : almhultTileIds(ROOT), only = opt('kind');
    const missing = ids.filter((id) => !tileOf(id));
    if (missing.length) { console.error(`audit:town: no tile ${missing.join(', ')}`); process.exit(1); }
    if (only && !(only in KINDS)) { console.error(`audit:town: --kind is one of ${Object.keys(KINDS).join(', ')}`); process.exit(1); }
    if (process.argv.includes('--streets')) {
        const list = streetsLeft(homesOf(ids), json<{ edges: Edge[] }>(join(ROOT, 'town/roads.gen.json'))!.edges), file = opt('json');
        printStreets(list, Number(opt('top') ?? 0));
        if (file) writeFileSync(file, JSON.stringify(list, null, 1));
        return;
    }
    if (flag('alike')) return printAlike(ids);
    const mine = new Set(ids), edges = pavementsOn('', json<{ edges: Edge[] }>(join(ROOT, 'town/roads.gen.json'))!.edges, DRIVE);
    const gardensOnly = flag('gardens'), faults = ids.flatMap((id) => { const f = gardensOnly ? auditGardens(id) : auditTile(id); process.stderr.write('.'); return f; });
    process.stderr.write('\n');

    if (!gardensOnly) townFaults(ids, edges, faults);

    const list = joined(faults.filter((f) => mine.has(f.tile) && (!only || f.kind === only)), 1).map((f) => {
        const [tile, x, z] = [tileOf(f.tile)!.t, f.x, f.z], site = siteOf(tile).near(x, z, 70), from = site.street(x, z);
        const d = from ? Math.hypot(from[0] - x, from[1] - z) : 60;
        return { ...f, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, size: Math.round(f.size * 10) / 10, score: Math.round(seen(f, d) * 10) / 10, part: partOf(f.tile), pos: posOf(x, z, f.out ?? (from && d > 1 ? [(from[0] - x) / d, (from[1] - z) / d] : undefined)) };
    }).sort((a, b) => b.score - a.score || a.tile.localeCompare(b.tile) || a.x - b.x || a.z - b.z);

    const parts = [...new Set(ids.map(partOf))], kinds = (Object.keys(KINDS) as Kind[]).filter((k) => !only || k === only);
    const n = (k: Kind, p?: string) => list.filter((f) => f.kind === k && (!p || f.part === p)).length;
    console.log(`${list.length} faults in ${ids.length} tiles\n`);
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
if (import.meta.main ?? process.argv[1] === import.meta.filename) main();
