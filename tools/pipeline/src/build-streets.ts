// Writes town/tiles/<id>/streets.gen.json: what is painted on each tile's streets (streets.ts) and
// the signs along them (signs.ts), and where cars can be parked.
//   node src/build-streets.ts      (pnpm build-streets)
// Reads data/raw/osm.json, the road graph's rules (roads.ts), town/buses.json and the committed tiles, so it needs
// neither the terrain nor a rebuild of the tiles. A tile with nothing on it gets no file. Deterministic.
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tileBounds, parseTileId, tileId, tileOfWorld, StreetGround } from '@elmhood/protocol';
import { loadGrid, frame } from './proj.ts';
import { loadOsm, pointInRing, type XZ } from './osm.ts';
import { buildRoadGraph } from './roads.ts';
import { clipPolygon, clipPolyline } from './clip.ts';
import { writeLines } from './lines.ts';
import { RAW, TILES, TOWN } from './paths.ts';
import { signs } from './signs.ts';
import { spawnsFor } from '../../../apps/client/src/physics/props/spawn.ts';
import { buildGraph } from '../../../packages/traffic/src/graph.ts';
import { landAreas } from './land.ts';
import { KEEP_FREE, KEEP_FREE_WAYS, PAVED_WEST_OF, LOT_FIXES, LOT_USE } from './parking-fixes.ts';
import { bays, busStops, corners, cycling, garageFronts, holds, kerbside, lineDist, lowered, type Box, type Use } from './streets.ts';

const f = frame(loadGrid());
const osm = loadOsm(f.lonLatToWorld);
const stamp = (JSON.parse(readFileSync(join(RAW, 'osm.json'), 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
const roads = buildRoadGraph(osm);
const ids = readdirSync(TILES).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d)).sort();
const footprints: XZ[][] = [], standing: XZ[] = [], rails: [XZ, XZ][] = [], props: XZ[] = [], solid: XZ[][] = [];
const houses: { id: string; kind: string; footprint: XZ[]; area: number; obb: { cx: number; cz: number; angle: number; len: number; wid: number } }[] = [];
// the stop and give-way signs of tile.gen.json are drawn from here instead
const DROPPED = new Set(['stop', 'give_way']);
for (const id of ids) {
  const t = JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8'));
  houses.push(...t.buildings);
  for (const s of spawnsFor(t)) props.push([s.x, s.z]);
  for (const b of t.barriers ?? []) solid.push(b.pts);
  for (const b of t.buildings) if (b.kind !== 'roof' && b.kind !== 'carport') footprints.push(b.footprint);
  for (const p of t.props) if (!DROPPED.has(p.kind)) standing.push(p.p);
  for (const [x, z] of t.trees) standing.push([x, z]);
  for (const r of t.rails) if (r.kind !== 'platform') for (let i = 0; i + 1 < r.pts.length; i++) rails.push([r.pts[i], r.pts[i + 1]]);
}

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
const lots = [...osm.areas.filter((a) => a.tags.amenity === 'parking'),
  ...osm.areas.filter((a) => a.id in LOT_FIXES).map((a) => ({ ...a, tags: { amenity: 'parking', surface: 'asphalt' } }))];
const { rows, aprons } = bays({
  areas: lots, roads: roads.edges, buildings: footprints,
  aisles: new Set(osm.ways.filter((w) => w.tags.service === 'parking_aisle').map((w) => w.id)),
  soft: land.filter((l) => ['grass', 'forest', 'water', 'pitch', 'cemetery'].includes(l.kind)).map((l) => l.area.outer),
  free: [...KEEP_FREE, ...osm.ways.filter((w) => w.id in KEEP_FREE_WAYS).map((w) => ({ pts: w.pts, r: KEEP_FREE_WAYS[w.id] }))],
});
// the fixed lots' ground is plain land: asphalt under all of it
for (const a of lots) if (a.id in LOT_FIXES) aprons.push({ id: `apron:${a.id}`, ring: clipPolygon(a.outer, { minX: -1e5, maxX: PAVED_WEST_OF, minZ: -1e5, maxZ: 1e5 }) });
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
const hold = holds(roads, osm.points, osm.ways);
const ground = new StreetGround({
  bands: roads.edges.filter((e) => e.drivable && !e.tunnel).map((e) => ({ pts: e.pts, width: e.width, street: e.name ?? e.way })),
  crossings: osm.points.filter((p) => p.tags.highway === 'crossing').map((p) => p.p),
  buildings: footprints.map((footprint) => ({ footprint })),
  railDistance: (x, z) => { let d = Infinity; for (const s of rails) if (Math.abs(s[0][0] - x) < 300 && Math.abs(s[0][1] - z) < 300) d = Math.min(d, lineDist([x, z], s)); return d; },
});
const bayCount = new Map<string, number>();
for (const r of park) bayCount.set(r.id, (bayCount.get(r.id) ?? 0) + r.at.length);
const sign = signs({ roads, ways: osm.ways, points: osm.points, holds: hold, ground, standing,
  bays: park,
  lots: osm.areas.filter((a) => bayCount.has(a.id) && !(a.id in LOT_FIXES)).map((area) => ({ area, bays: bayCount.get(area.id)! })) });
const cyc = cycling(osm.ways, roads), bus = busStops(JSON.parse(readFileSync(join(TOWN, 'buses.json'), 'utf8')), roads);
const syms = [...cyc.syms, ...bus], lines = cyc.lines, dips = lowered(osm.points);

const of = (p: XZ) => { const t = tileOfWorld(p[0], p[1]); return tileId(t.tx, t.ty); };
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
    bays: park.map(({ no, at, ...r }) => {
      const mine = at.flatMap((p, i) => (of([p[0], p[1]]) === id ? [i] : [])), none = mine.flatMap((i, k) => (no?.includes(i) ? [k] : []));
      return { ...r, ...(none.length ? { no: none } : {}), at: mine.map((i) => at[i]) };
    }).filter((r) => r.at.length),
    aprons: aprons.map((p) => ({ ...p, ring: clipPolygon(p.ring, b) })).filter((p) => p.ring.length > 2),
    // a crossing by the tile's edge lowers the kerb on both sides of it
    dips: dips.filter(([x, z]) => x > b.minX - 12 && x < b.maxX + 12 && z > b.minZ - 12 && z < b.maxZ + 12),
  };
  const file = join(TILES, id, 'streets.gen.json');
  if (Object.values(lists).some((l) => l.length)) {
    writeFileSync(file, writeLines({ generated: 'tools/pipeline - do not edit', id, osm: stamp }, lists));
    files++;
  } else if (existsSync(file)) unlinkSync(file);
}
const blocked = park.reduce((s, r) => s + (r.no?.length ?? 0), 0);
const n = park.reduce((s, r) => s + r.at.length, 0);
console.log(`streets: ${hold.filter((h) => h.k === 'yield').length} give way, ${hold.filter((h) => h.k === 'stop').length} stop, ${n} bays in ${park.length} rows (${blocked} no car can stand in), `
  + `${syms.length} symbols, ${lines.length} cycle lines, ${aprons.length} aprons, ${dips.length} lowered kerbs, ${sign.filter((s) => 's' in s).length} signs, ${sign.filter((s) => 'names' in s).length} corners with street names -> ${files} tiles' streets.gen.json`);
