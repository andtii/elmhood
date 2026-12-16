// Writes town/tiles/<id>/streets.gen.json: what is painted on each tile's streets (streets.ts) and
// the signs along them (signs.ts), what else stands in them (street-things.ts), and where cars can be parked.
//   node src/build-streets.ts      (pnpm build-streets)
//   node src/build-streets.ts --area Diö   a town of the region (area.ts): its own raw data and only its tiles
//   node src/build-streets.ts --all        Älmhult and every town of the region, one after the other
// Reads data/raw/osm.json, the road graph's rules (roads.ts), town/buses.json and the committed tiles, so it needs
// neither the terrain nor a rebuild of the tiles. A tile with nothing on it gets no file. Deterministic.
// What it was made from goes into town/streets.gen.json (streets-made.ts): a test fails when that has changed since.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tileBounds, parseTileId, tileId, tileOfWorld, StreetGround } from '@elmhood/protocol';
import { loadGrid, frame } from './proj.ts';
import { areaArg, areaTileIds, loadRegion, resolveArea } from './area.ts';
import { loadOsm, pointInRing, type XZ } from './osm.ts';
import { buildRoadGraph } from './roads.ts';
import { cutDrives, type House } from './lm-houses.ts';
import { clipPolygon, clipPolyline } from './clip.ts';
import { writeLines } from './lines.ts';
import { TILES, TOWN } from './paths.ts';
import { signs } from './signs.ts';
import { spawnsFor } from '../../../apps/client/src/physics/props/spawn.ts';
import { buildGraph } from '../../../packages/traffic/src/graph.ts';
import { landAreas } from './land.ts';
import { KEEP_FREE, KEEP_FREE_AROUND, KEEP_FREE_WAYS, PAVED_WEST_OF, LOT_FIXES, LOT_USE } from './parking-fixes.ts';
import { HAND_PLACED, withoutHandPlaced } from './hand-placed.ts';
import { RAIL_WALKS } from './street-fixes.ts';
import { made, madeFile } from './streets-made.ts';
import { ISLAND, SHELTER, barriers, islands, racks, shelters, type Thing } from './street-things.ts';
import { shopFronts } from './shop-fronts.ts';
import { FRONT_SKIP } from './shop-front-fixes.ts';
import { bays, busStops, corners, cycling, garageFronts, holds, kerbside, lineDist, lowered, yawOf, type Box, type Use } from './streets.ts';

const region = loadRegion();
if (process.argv.includes('--all')) {
  for (const t of region.towns) {
    const { status } = spawnSync(process.execPath, [import.meta.filename, '--area', t.name], { stdio: 'inherit' });
    if (status) process.exit(status);
  }
  process.exit();
}
const area = resolveArea(areaArg(process.argv.slice(2)).name, loadGrid(), region);
const f = frame(area.grid);
const osm = loadOsm(f.lonLatToWorld, join(area.raw, 'osm.json'));
const stamp = (JSON.parse(readFileSync(join(area.raw, 'osm.json'), 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
// OSM's drives that run into Lantmäteriet's halls end at the walls, as in build.ts
const lacking = join(area.roadsFile, '../houses.gen.json');
if (area.key && existsSync(lacking)) cutDrives(osm, JSON.parse(readFileSync(lacking, 'utf8')).houses as House[]);
const roads = buildRoadGraph(osm);
const ids = areaTileIds(area, region, readdirSync(TILES));
const footprints: XZ[][] = [], standing: XZ[] = [], rails: [XZ, XZ][] = [], stands: XZ[] = [], roofs: XZ[] = [], props: XZ[] = [], solid: XZ[][] = [];
const houses: { id: string; kind: string; footprint: XZ[]; area: number; obb: { cx: number; cz: number; angle: number; len: number; wid: number } }[] = [];
/** the tiles' ground (5 m grids), pavements, squares and car parks, and hedges, fences and walls: for the shops' paving */
const terrain = new Map<string, { step: number; n: number; origin: XZ; heights: number[] }>(), pavedRings: XZ[][] = [], fences: XZ[][] = [];
// the stop and give-way signs of tile.gen.json are drawn from here instead
const DROPPED = new Set(['stop', 'give_way']);
for (const id of ids) {
  const t = JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8'));
  houses.push(...t.buildings);
  terrain.set(id, t.terrain[0]);
  for (const a of t.areas) if (a.kind === 'paved' || a.kind === 'pedestrian' || a.kind === 'parking') pavedRings.push(a.ring);
  for (const f of t.barriers ?? []) fences.push(f.pts);
  for (const s of spawnsFor(t)) props.push([s.x, s.z]);
  for (const b of t.barriers ?? []) solid.push(b.pts);
  for (const b of t.buildings) if (b.kind !== 'roof' && b.kind !== 'carport') footprints.push(b.footprint);
  for (const p of t.props) if (p.kind === 'bicycle_parking') stands.push(p.p);
  for (const p of t.props) if (!DROPPED.has(p.kind)) standing.push(p.p);
  for (const [x, z] of t.trees) standing.push([x, z]);
  for (const r of t.rails) if (r.kind !== 'platform') for (let i = 0; i + 1 < r.pts.length; i++) rails.push([r.pts[i], r.pts[i + 1]]);
}

const of = (p: XZ) => { const t = tileOfWorld(p[0], p[1]); return tileId(t.tx, t.ty); };

// ---- where cars can be parked
/** Cars drive here (packages/traffic): within 1.25 m of these lines (half a car and some room). */
const lanes = new Map<string, XZ[][]>();
for (const p of buildGraph(roads as never).paths) for (let i = 0; i + 1 < p.xs.length; i++) {
  const a: XZ = [p.xs[i], p.zs[i]], b: XZ = [p.xs[i + 1], p.zs[i + 1]];
  for (let x = Math.floor((Math.min(a[0], b[0]) - 6) / 16); x <= Math.floor((Math.max(a[0], b[0]) + 6) / 16); x++)
    for (let z = Math.floor((Math.min(a[1], b[1]) - 6) / 16); z <= Math.floor((Math.max(a[1], b[1]) + 6) / 16); z++) {
      const k = `${x},${z}`, l = lanes.get(k); if (l) l.push([a, b]); else lanes.set(k, [[a, b]]);
    }
}
const offLanes = (b: Box) => {
  const cs = corners(b, 0.1), probes = [b.c, ...cs, ...cs.map((p, i): XZ => [(p[0] + cs[(i + 1) % 4][0]) / 2, (p[1] + cs[(i + 1) % 4][1]) / 2])];
  return (lanes.get(`${Math.floor(b.c[0] / 16)},${Math.floor(b.c[1] / 16)}`) ?? []).every((l) => probes.every((p) => lineDist(p, l) > 1.25));
};
const inBox = (b: Box, p: XZ, pad: number) => {
  const dx = p[0] - b.c[0], dz = p[1] - b.c[1];
  return Math.abs(dx * b.ux + dz * b.uz) < b.hu + pad && Math.abs(-dx * b.uz + dz * b.ux) < b.hv + pad;
};
const things = new Map<string, XZ[]>();
const cell = (x: number, z: number) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
const note = (p: XZ) => { const l = things.get(cell(...p)); if (l) l.push(p); else things.set(cell(...p), [p]); };
[...standing, ...props].forEach(note);
for (const l of solid) for (let i = 0; i + 1 < l.length; i++) {
  const n = Math.ceil(Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]));
  for (let k = 0; k <= n; k++) note([l[i][0] + ((l[i + 1][0] - l[i][0]) * k) / (n || 1), l[i][1] + ((l[i + 1][1] - l[i][1]) * k) / (n || 1)]);
}
const empty = (b: Box) => {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
    for (const p of things.get(cell(b.c[0] + i * 16, b.c[1] + j * 16)) ?? []) if (inBox(b, p, 0.35)) return false;
  return true;
};
const land = landAreas(osm.areas);
const noHouse = (b: Box, own = '') => !houses.some((h) => h.id !== own && Math.hypot(h.obb.cx - b.c[0], h.obb.cz - b.c[1]) < h.obb.len + 6 && [b.c, ...corners(b, 0.1)].some((p) => pointInRing(p, h.footprint)));
const openGround = (b: Box) => offLanes(b) && empty(b) && noHouse(b)
  && !land.some((l) => (l.kind === 'water' || l.kind === 'forest' || l.kind === 'pitch') && pointInRing(b.c, l.area.outer));
// a town of the region: no bay across a walking way, or in front of a place's door (Älmhult's car parks are as they were)
const WALKS = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian']);
const townFree = area.key ? [
  ...roads.edges.filter((e) => WALKS.has(e.kind)).map((e) => ({ pts: e.pts, r: e.width / 2 + 0.2 })),
  // the walks OSM has that make no edge of the graph, and garages (a garage door is a drive's end)
  ...osm.ways.filter((w) => WALKS.has(w.tags.highway ?? '')).map((w) => ({ pts: w.pts, r: 1.3 })),
  ...osm.ways.filter((w) => w.closed && (w.tags.building === 'garage' || w.tags.building === 'garages')).map((w) => ({ pts: w.pts, r: 0.3 })),
  ...houses.filter((h) => h.id.startsWith('lm') && (h.kind === 'garage' || h.kind === 'garages')).map((h) => ({ pts: [...h.footprint, h.footprint[0]], r: 0.3 })),   // (lm-houses.ts)
  ...(JSON.parse(readFileSync(join(TOWN, `areas/${area.key}/places.gen.json`), 'utf8')).places as { door?: { x: number; z: number; nx: number; nz: number } }[])
    .flatMap((p) => (p.door ? [{ pts: [[p.door.x, p.door.z], [p.door.x + p.door.nx * 2.5, p.door.z + p.door.nz * 2.5]] as XZ[], r: 1.2 }] : [])),
] : [];
const lots = [...osm.areas.filter((a) => a.tags.amenity === 'parking'),
  ...osm.areas.filter((a) => a.id in LOT_FIXES).map((a) => ({ ...a, tags: { amenity: 'parking', surface: 'asphalt' } }))];
const { rows, aprons } = bays({
  areas: lots, roads: roads.edges, buildings: footprints,
  aisles: new Set(osm.ways.filter((w) => w.tags.service === 'parking_aisle').map((w) => w.id)),
  soft: land.filter((l) => ['grass', 'forest', 'water', 'pitch', 'cemetery'].includes(l.kind)).map((l) => l.area.outer),
  free: [...KEEP_FREE, ...osm.ways.filter((w) => w.id in KEEP_FREE_WAYS).map((w) => ({ pts: w.pts, r: KEEP_FREE_WAYS[w.id] })),
    ...osm.ways.filter((w) => w.id in KEEP_FREE_AROUND).map((w) => ({ pts: w.pts, r: KEEP_FREE_AROUND[w.id].r })),
    ...(area.key ? townFree : [])],
  barriers: fences,
});
// a town of the region: paving before its shops, from the wall to the street (shop-fronts.ts)
const frontage: { id: string; ring: XZ[]; level?: 'walk' }[] = [], frontDips: XZ[] = [];
if (area.key) {
  const heightAt = (x: number, z: number) => {
    const g = terrain.get(of([x, z]));
    if (!g) return 0;
    const fi = Math.max(0, Math.min(g.n - 1.001, (x - g.origin[0]) / g.step)), fj = Math.max(0, Math.min(g.n - 1.001, (z - g.origin[1]) / g.step));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, h = (a: number, c: number) => g.heights[c * g.n + a];
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  };
  const fronts = shopFronts({
    places: JSON.parse(readFileSync(join(TOWN, `areas/${area.key}/places.gen.json`), 'utf8')).places,
    buildings: new Map(houses.map((h) => [h.id, h.footprint])), footprints,
    ways: roads.edges.filter((e) => !e.tunnel).map((e) => ({ pts: e.pts, width: e.width, ...(WALKS.has(e.kind) ? { walk: true } : {}) })), paved: pavedRings,
    barriers: fences, water: land.filter((l) => l.kind === 'water').map((l) => l.area.outer), height: heightAt, skip: new Set(Object.keys(FRONT_SKIP)),
  });
  for (const f of fronts) console.log(`  shop front ${f.id} (${f.places.join(', ')}): ${f.depth} m out${f.depth > 12 ? '  <- 12..16 m' : ''}${f.level ? ', at a footway\'s level' : ''}`);
  frontage.push(...fronts.map(({ id, ring, level }) => ({ id, ring, ...(level ? { level } : {}) })));
  frontDips.push(...fronts.flatMap((f) => f.dips ?? []));
}
// the fixed lots' ground is plain land: asphalt under all of it
// (Älmhult's, not east of the museum's forecourt; a town's fixed lot is a larger yard whose own ground stays)
if (!area.key) for (const a of lots) if (a.id in LOT_FIXES) aprons.push({ id: `apron:${a.id}`, ring: clipPolygon(a.outer, { minX: -1e5, maxX: PAVED_WEST_OF, minZ: -1e5, maxZ: 1e5 }) });
const crossingPts = osm.points.filter((p) => p.tags.highway === 'crossing').map((p) => p.p);
const park = [...rows, ...kerbside(roads, crossingPts, openGround), ...garageFronts(houses, roads, openGround)];
const HOME = new Set(['apartments', 'terrace', 'house', 'detached', 'residential', 'semidetached_house', 'bungalow']);
const SHOP = new Set(['retail', 'supermarket', 'commercial']), WORK = new Set(['industrial', 'office', 'warehouse', 'school', 'hospital', 'train_station']);
for (const r of park) {
  const [x, z] = r.at[Math.floor(r.at.length / 2)];
  const sum = { home: 0, shop: 0, work: 0 };
  for (const h of houses) if (Math.hypot(h.obb.cx - x, h.obb.cz - z) < 80) {
    if (HOME.has(h.kind)) sum.home += h.area; else if (SHOP.has(h.kind)) sum.shop += h.area; else if (WORK.has(h.kind)) sum.work += h.area;
  }
  const most = (['home', 'shop', 'work'] as const).reduce((a, b) => (sum[b] > sum[a] ? b : a));
  const on = land.filter((l) => pointInRing([x, z], l.area.outer)).map((l) => l.kind);
  r.use ??= LOT_USE[r.id] ?? LOT_FIXES[r.id]?.use ?? (sum[most] > 150 ? most
    : on.includes('commercial') ? 'shop' : on.includes('industrial') ? 'work' : on.includes('residential') ? 'home' : 'mixed') as Use;
  // the car itself, a little smaller than its bay
  const no = r.at.flatMap(([bx, bz, a], i) => {
    const b: Box = { c: [bx, bz], ux: Math.sin(a), uz: Math.cos(a), hu: 2.35, hv: 0.95 };
    return offLanes(b) && empty(b) ? [] : [i];
  });
  if (no.length) r.no = no;
}
/** How far p is from the nearest lane's middle (at most 6 m). */
const traffic = (p: XZ) => Math.min(6, ...(lanes.get(`${Math.floor(p[0] / 16)},${Math.floor(p[1] / 16)}`) ?? []).map((l) => lineDist(p, l)));
const hold = holds(roads, osm.points, osm.ways);
const ground = new StreetGround({
  bands: roads.edges.filter((e) => e.drivable && !e.tunnel).map((e) => ({ pts: e.pts, width: e.width, street: e.name ?? e.way })),
  crossings: osm.points.filter((p) => p.tags.highway === 'crossing').map((p) => p.p),
  buildings: footprints.map((footprint) => ({ footprint })),
  railDistance: (x, z) => { let d = Infinity; for (const s of rails) if (Math.abs(s[0][0] - x) < 300 && Math.abs(s[0][1] - z) < 300) d = Math.min(d, lineDist([x, z], s)); return d; },
});
// the crosses and the gates where a path crosses the railway without lights
const walks = RAIL_WALKS.filter((w) => roads.edges.some((e) => e.way === w.way));
const gates = walks.flatMap((w) => [-1, 1].map((s) => ({ id: w.way, tags: { barrier: 'cycle_barrier' }, p: [w.at[0] + w.dir[0] * w.gate * s, w.at[1] + w.dir[1] * w.gate * s] as XZ })));
const bayCount = new Map<string, number>();
for (const r of park) bayCount.set(r.id, (bayCount.get(r.id) ?? 0) + r.at.length);
const sign = signs({ roads, ways: osm.ways, points: osm.points, holds: hold, ground, standing,
  bays: park,
  lots: osm.areas.filter((a) => bayCount.has(a.id) && !(a.id in LOT_FIXES)).map((area) => ({ area, bays: bayCount.get(area.id)! })) });
// each to the right of whoever comes to the track, and turned to them
for (const w of walks) for (const s of [-1, 1]) {
  const [tx, tz] = [-w.dir[0] * s, -w.dir[1] * s], off = 2;
  sign.push({ p: [w.at[0] - tx * w.cross - tz * off, w.at[1] - tz * w.cross + tx * off].map((v) => Math.round(v * 100) / 100) as XZ, a: yawOf(-tx, -tz), s: ['railway'] });
}

// ---- what else stands in the streets
// buses.json is Älmhult's: a town of the region has none yet; each has its own places.gen.json
const timetable = area.key ? { stops: [], shapes: [], trips: [] } : JSON.parse(readFileSync(join(TOWN, 'buses.json'), 'utf8'));
/** Without what a tile places by hand (hand-placed.ts). */
const ours = (things: Thing[], ...kinds: Thing['k'][]): Thing[] => {
  const r = withoutHandPlaced(things, HAND_PLACED.filter((e) => ids.includes(e.tile) && kinds.includes(e.k)));
  if (r.unmatched.length) throw new Error(`hand-placed.ts: nothing to leave out any more for ${r.unmatched.map((e) => `${e.tile} ${e.k} ${e.at}`).join('; ')}`);
  return r.things;
};
const inBays = park.flatMap((r) => r.at.map(([x, z, a]): XZ[] => corners({ c: [x, z], ux: Math.sin(a), uz: Math.cos(a), hu: 2.6, hv: 1.3 }, 0)));
const room = {
  roads, ground, standing: [...standing, ...sign.map((s) => s.p)],
  soft: [...inBays, ...land.filter((l) => l.kind === 'water' || l.kind === 'pitch').map((l) => l.area.outer)],
};
for (const a of osm.areas) if (a.tags.amenity === 'shelter') roofs.push(a.outer[0]);
for (const w of osm.ways) if (w.tags.amenity === 'shelter') roofs.push(w.pts[0]);
const wait = ours(shelters((timetable.stops as { x: number; z: number; deps: number; pole: number[] }[]).map((s) => ({ p: (s.pole.length === 3 ? [s.pole[0], s.pole[1]] : [s.x, s.z]) as XZ, deps: s.deps })), roofs, room), 'shelter');
room.soft.push(...wait.map((t) => corners({ c: t.p, ux: Math.cos(t.a), uz: -Math.sin(t.a), hu: SHELTER.w / 2 + 0.5, hv: SHELTER.d / 2 + 0.5 }, 0)));
const CYCLED_TO = new Set(['grocery', 'library', 'school', 'sport', 'culture', 'pharmacy']);
const doors = (JSON.parse(readFileSync(join(TOWN, area.key ? `areas/${area.key}/places.gen.json` : 'places.gen.json'), 'utf8')).places as { kind: string; door?: { x: number; z: number; nx: number; nz: number } }[])
  .flatMap((p) => (p.door && CYCLED_TO.has(p.kind) ? [p.door] : []));
const refuge = islands(osm.points, roads, traffic);
const stood: Thing[] = [...wait, ...refuge, ...ours(barriers([...osm.points, ...gates], osm.ways, roads).filter((t) => traffic(t.p) > 1.6
  && !sign.some((s) => Math.hypot(s.p[0] - t.p[0], s.p[1] - t.p[1]) < 0.8) && !inBays.some((r) => pointInRing(t.p, r))), 'bollard', 'block', 'hoop'), ...ours(racks(doors, stands, room), 'rack')];
// the far end of a refuge tells which side to pass it on
for (const t of refuge) {
  const on = (ISLAND.to - ISLAND.from) / 2 - 0.35;
  sign.push({ p: [Math.round((t.p[0] + Math.sin(t.a) * on) * 100) / 100, Math.round((t.p[1] + Math.cos(t.a) * on) * 100) / 100], a: t.a, s: ['keepright'] });
}

const cyc = cycling(osm.ways, roads), bus = busStops(timetable, roads);
const syms = [...cyc.syms, ...bus], lines = cyc.lines, dips = [...lowered(osm.points), ...frontDips];

let files = 0;
for (const id of ids) {
  const { tx, ty } = parseTileId(id), b = tileBounds(tx, ty);
  const lists = {
    paint: [
      ...hold.filter((h) => of(h.p) === id),
      ...syms.filter((s) => of(s.p) === id),
      ...lines.flatMap((l) => clipPolyline(l.pts, b).map((pts) => ({ ...l, pts }))),
    ],
    signs: sign.filter((s) => of(s.p) === id),
    things: stood.filter((t) => of(t.p) === id),
    bays: park.map(({ no, at, ...r }) => {
      const mine = at.flatMap((p, i) => (of([p[0], p[1]]) === id ? [i] : [])), none = mine.flatMap((i, k) => (no?.includes(i) ? [k] : []));
      return { ...r, ...(none.length ? { no: none } : {}), at: mine.map((i) => at[i]) };
    }).filter((r) => r.at.length),
    aprons: aprons.map((p) => ({ ...p, ring: clipPolygon(p.ring, b) })).filter((p) => p.ring.length > 2),
    // paving before a town's shops (only where there is some: Älmhult's files are as they were)
    ...((f) => (f.length ? { fronts: f } : {}))(frontage.map((p) => ({ ...p, ring: clipPolygon(p.ring, b) })).filter((p) => p.ring.length > 2)),
    // a crossing by the tile's edge lowers the kerb on both sides of it
    dips: dips.filter(([x, z]) => x > b.minX - 12 && x < b.maxX + 12 && z > b.minZ - 12 && z < b.maxZ + 12),
  };
  const file = join(TILES, id, 'streets.gen.json');
  if (Object.values(lists).some((l) => l.length)) {
    writeFileSync(file, writeLines({ generated: 'tools/pipeline - do not edit', id, osm: stamp }, lists));
    files++;
  } else if (existsSync(file)) unlinkSync(file);
}
writeFileSync(madeFile(area), `${JSON.stringify({ generated: 'tools/pipeline - do not edit', ...made(area, region) }, null, 2)}\n`);
const blocked = park.reduce((s, r) => s + (r.no?.length ?? 0), 0);
const n = park.reduce((s, r) => s + r.at.length, 0);
console.log(`streets: ${hold.filter((h) => h.k === 'yield').length} give way, ${hold.filter((h) => h.k === 'stop').length} stop, ${n} bays in ${park.length} rows (${blocked} no car can stand in), `
  + `${syms.length} symbols, ${lines.length} cycle lines, ${aprons.length} aprons, ${dips.length} lowered kerbs, ${sign.filter((s) => 's' in s).length} signs, ${sign.filter((s) => 'names' in s).length} corners with street names, ${wait.length} bus shelters, ${refuge.length} island ends, ${stood.length - wait.length - refuge.length} racks and barriers -> ${files} tiles' streets.gen.json`);
