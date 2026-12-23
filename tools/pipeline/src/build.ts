// Builds generated town data from data/raw:
//   node src/build.ts            all tiles in the grid area + town/roads.gen.json
//   node src/build.ts +0_+0 ...  just these tiles (roads.gen.json untouched)
//   node src/build.ts --area Diö [ids]  a town of the region (town/region.json, area.ts): its tiles,
//                                and its own roads, rail and addresses in town/areas/<key>/
// Writes ONLY *.gen.json files. Output is deterministic: same inputs -> same bytes.
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { areaArg, loadRegion, resolveArea } from './area.ts';
import { BRIDGES, bridgeHeight, deckPoint, inTunnel, tileId, parseTileId, tileBounds, tileOfWorld, tunnelEdge, StreetGround, type TileCoord } from '@elmhood/protocol';
import { loadGrid, frame } from './proj.ts';
import { loadOsm, centroid, pointInRing, type XZ } from './osm.ts';
import { loadDem, type Dem } from './dem.ts';
import { GROUND_FIXES, withGroundFixes } from './ground-fixes.ts';
import { AREA_FIXES, BARRIERS_LEFT_OUT, BARRIER_COLOURS, BARRIER_FIXES, LAMP_FIXES, LAMP_SIDES, LAMPS_LEFT_OUT } from './area-fixes.ts';
import { buildRoadGraph, type RoadGraph } from './roads.ts';
import { twiceMapped } from './twice-mapped.ts';
import { genBuilding, cleanRing, type GenBuilding } from './buildings.ts';
import { landAreas, LAND_ORDER } from './land.ts';
import { clipPolygon, clipPolyline, type Rect } from './clip.ts';

/** How far beyond its carriageway a street's ground reaches: kerb, pavement, junction fillet. */
const SEAM_REACH = 8;
import { seeded } from './rng.ts';
import { writeLines } from './lines.ts';
import { withLandforms, landformsIn } from './landforms.ts';
import { ROOFS_FILE, TILES, TOWN } from './paths.ts';
import { houseOffsets } from './house-offsets.ts';
import { withRoof, type Roof as MeasuredRoof } from './lm-roofs.ts';
import { LINE_TOWNS } from './line.ts';
import { buildAddressIndex } from './addresses.ts';
import { buildRailNet, PLATFORM_TOP } from './rail.ts';
import { meetLine } from './rail-seam.ts';
import { checkRailBridges } from './rail-bridges.ts';
import { loadBorder } from './border.ts';
import { inKommun } from '../../../packages/protocol/src/kommun.ts';
import { edgeDist, segDist } from '../../../packages/protocol/src/segment.ts';
import { FRONT_GARDENS } from './frontage-fixes.ts';
import { TOWN_KINDS, frontageStrips, inArea, shopfronts } from './frontage.ts';
import { guessPavements } from './guessed-pavements.ts';
import { islands, leftovers, slivers, type GapInput } from './gaps.ts';
import { GAPS_LEFT, ISLANDS_PAVED } from './gap-fixes.ts';
import { asArea, cutDrives, isOutbuilding, type House } from './lm-houses.ts';
import { outside, roadBed } from './road-bed.ts';
import { tunnelCover } from './tunnel-cover.ts';
import { gradeRoads, gradeRuns, heightsAlong } from './grade.ts';

/** Towns that had their lamps before Lantmäteriet's sheds and garages came (Älmhult's key is ''): no lamp more or moved for one of those alone. */
const LIT_BEFORE = new Set(['', 'dio']);

const TERRAIN_STEP = 5; // metres between terrain samples
const r2 = (v: number) => Math.round(v * 100) / 100;

const { name: areaName, rest: args } = areaArg(process.argv.slice(2));
const area = resolveArea(areaName, loadGrid(), loadRegion());
const grid = area.grid;
const f = frame(grid);
if (area.key) mkdirSync(dirname(area.roadsFile), { recursive: true });
const all = args.length === 0;
const tiles: TileCoord[] = [];
if (all) {
  for (let ty = grid.area.tyMin; ty <= grid.area.tyMax; ty++)
    for (let tx = grid.area.txMin; tx <= grid.area.txMax; tx++) tiles.push({ tx, ty });
} else tiles.push(...args.map(parseTileId));

const osm = loadOsm(f.lonLatToWorld, join(area.raw, 'osm.json'));
const border = loadBorder();
// how far the houses were moved to where they stand (loadOsm did it)
const houseMoves = area.key ? [] : houseOffsets(), offsetOf = new Map(houseMoves.map((m) => [m.id, m.d]));
checkRailBridges(osm.ways, (x, z) => inKommun(border, x, z));
// the buildings OSM lacks here (build-lm-houses.ts), as if it had them
const lacking = join(dirname(area.roadsFile), 'houses.gen.json');
if (existsSync(lacking)) {
  const houses = JSON.parse(readFileSync(lacking, 'utf8')).houses as House[];
  osm.areas.push(...houses.map(asArea));
  // OSM's drives that run into their halls end at the walls
  const cut = cutDrives(osm, houses);
  if (cut.length) console.log(`drives ended at Lantmäteriet's halls: ${cut.join(' ')}`);
}
const dem = withGroundFixes(withLandforms(await loadDem(grid, area.key || 'almhult')));
const osmStamp = (JSON.parse(readFileSync(join(area.raw, 'osm.json'), 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
const roads = buildRoadGraph(osm);
// Railway track graph + smoothed rail profile (rail.ts); also grades the terrain along the bed.
// A town on the line (line.ts) takes the line's heights for its tracks (town/line.gen.json), so trains
// on the line and on the town's own tracks run at the same height; the file says so (`heights`), and
// the line then keeps its own smoothing there (build-line.ts).
// Älmhult kept heights of its own on the surface model, which the line followed; on measured ground it takes
// the line's too.
const onLine = (!!area.key || dem.source === 'lantmateriet') && LINE_TOWNS.includes(grid.name ?? '') && existsSync(join(TOWN, 'line.gen.json'));
const lineTracks = onLine ? (JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8')).edges as { pts: [number, number, number][] }[]).map((e) => e.pts) : [];
const railNet = buildRailNet(osm, dem, {
  minX: grid.area.txMin * grid.tileSize, maxX: (grid.area.txMax + 1) * grid.tileSize,
  minZ: -(grid.area.tyMax + 1) * grid.tileSize, maxZ: -grid.area.tyMin * grid.tileSize,
}, area.centreZ, false, [], lineTracks);
// where Älmhult keeps its own heights, beyond its box its tracks meet the line's (rail-seam.ts)
const ownRail = !area.key && !onLine && existsSync(join(TOWN, 'line.gen.json'));
const railOut = ownRail ? meetLine({ nodes: railNet.nodes, edges: railNet.edges }, (JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8')).edges as { pts: [number, number, number][] }[]).map((e) => e.pts), {
  minX: grid.area.txMin * grid.tileSize, maxX: (grid.area.txMax + 1) * grid.tileSize,
  minZ: -(grid.area.tyMax + 1) * grid.tileSize, maxZ: -grid.area.tyMin * grid.tileSize,
}) : railNet;
writeFileSync(area.railFile, writeLines({
  generated: 'tools/pipeline - do not edit', osm: osmStamp, ...(onLine ? { heights: 'line' } : {}),
  note: 'Railway track graph (rail.ts). pts: [x, y, z], y = top of rail. stops: platform ends a/b (south end first) per platform and the tracks along it. portals: where main tracks leave the extent.',
}, { nodes: railOut.nodes, edges: railOut.edges, stops: railNet.stops, portals: railNet.portals }));
console.log(`rail: ${railNet.nodes.length} nodes, ${railNet.edges.length} edges, ${railNet.stops.length} stops -> ${area.railFile}`);

/** The buildings a tile draws by hand. */
const handMade = new Set(readdirSync(TILES).flatMap((t) => (existsSync(join(TILES, t, 'buildings')) ? readdirSync(join(TILES, t, 'buildings')) : [])));
// Buildings belong to the tile containing their footprint centroid.
const buildingsByTile = new Map<string, GenBuilding[]>();
// their roofs as the laser measured them (build-lm-roofs.ts)
const roofs = new Map(area.key || !existsSync(ROOFS_FILE) ? [] : (JSON.parse(readFileSync(ROOFS_FILE, 'utf8')).roofs as MeasuredRoof[]).map((r) => [r.id, r]));
// (a main part's middle goes along with its house)
for (const { id, d } of houseMoves) { const r = roofs.get(id); if (r?.main) roofs.set(id, { ...r, main: [r2(r.main[0] + d[0]), r2(r.main[1] + d[1])] }); }
for (const a of osm.areas) {
  if (!a.tags.building) continue;
  const made = genBuilding(a, dem);
  if (!made) continue;
  const b = withRoof(made, roofs.get(made.id));
  // the tile where the map has it, also when it was moved over the edge: its looks and what is made by hand lie there
  const [cx, cz] = centroid(b.footprint), [dx, dz] = offsetOf.get(b.id) ?? [0, 0];
  const t = tileOfWorld(cx - dx, cz - dz);
  const id = tileId(t.tx, t.ty);
  if (!buildingsByTile.has(id)) buildingsByTile.set(id, []);
  buildingsByTile.get(id)!.push(b);
}
// one that the map has twice stands there once (twice-mapped.ts)
const twice = twiceMapped([...buildingsByTile.values()].flat(), (id) => handMade.has(id));
for (const [id, l] of buildingsByTile) buildingsByTile.set(id, l.filter((b) => !twice.has(b.id)));
if (twice.size) console.log(`mapped twice, left out: ${[...twice].join(' ')}`);
const land = landAreas(osm.areas);
// Paving from the drawn pavement up to the house fronts in town (frontage.ts), town-wide once.
const isShop = ({ tags: t }: { tags: Record<string, string> }) => !!(t.shop || t.office || t.craft)
  || ['cafe', 'restaurant', 'fast_food', 'bar', 'pub', 'bank', 'pharmacy', 'dentist', 'doctors', 'clinic', 'library',
    'townhall', 'post_office', 'ice_cream', 'hairdresser', 'theatre', 'cinema', 'arts_centre', 'marketplace'].includes(t.amenity ?? '');
const shops = osm.points.filter(isShop).map((p) => p.p);
const allBuildings = [...buildingsByTile.values()].flat(), gardens = new Set(Object.keys(FRONT_GARDENS));
const builtUp = land.filter((l) => l.kind === 'residential' || l.kind === 'commercial' || l.kind === 'industrial').map((l) => l.area);
// a pavement that is only our guess gives way to a house in it (guessed-pavements.ts)
const bare = guessPavements(roads.edges, allBuildings, (p) => builtUp.some((a) => inArea(p, a)));
console.log(`guessed pavements that give way to a house: ${bare.size} streets`);
const frontage = frontageStrips({
  edges: roads.edges,
  buildings: allBuildings,
  builtUp,
  keep: land.filter((l) => ['grass', 'water', 'pitch', 'cemetery', 'forest', 'sand'].includes(l.kind)).map((l) => l.area),
  // what makes a shopfront: a shop, café, restaurant, office, craft or public service inside
  gardens,
  shops,
});
// and the small pieces shut in between all that in the town's middle (gaps.ts)
const isFront = shopfronts(allBuildings, shops);
const shutIn: GapInput = {
  edges: roads.edges, builtUp,
  // a shop drawn as its whole building counts too
  shops: [...shops, ...osm.areas.filter(isShop).map((a) => centroid(a.outer))],
  buildings: allBuildings.filter((b) => b.kind !== 'roof' && b.kind !== 'carport')
    .map((b) => ({ footprint: b.footprint, town: !gardens.has(b.id) && (isFront.has(b.id) || TOWN_KINDS.has(b.kind)) })),
  keep: land.filter((l) => !['residential', 'commercial', 'industrial', 'parking'].includes(l.kind)).map((l) => l.area),
  parking: land.filter((l) => l.kind === 'parking').map((l) => l.area),
  paved: [...frontage, ...AREA_FIXES.map((a) => (a.kind === 'paved' ? { ring: a.ring, level: 'pavement' } : { ring: a.ring, level: 'road' }))],
  trees: osm.points.filter((p) => p.tags.natural === 'tree').map((p) => p.p),
  lines: [...osm.ways.filter((w) => (w.tags.barrier && !['kerb', 'fence', 'guard_rail'].includes(w.tags.barrier)) || w.tags.railway).map((w) => w.pts),
    ...BARRIER_FIXES.filter((f) => f.kind !== 'fence').map((f) => f.pts)],
  fences: [...osm.ways.filter((w) => w.tags.barrier === 'fence' || w.tags.barrier === 'guard_rail').map((w) => w.pts),
    ...BARRIER_FIXES.filter((f) => f.kind === 'fence').map((f) => f.pts)],
  left: Object.values(GAPS_LEFT).map((g) => g.at),
};
const gaps = [...leftovers(shutIn), ...slivers(shutIn, tiles)];
// and the islands of ground the asphalt shuts in on works' and shops' land: grass inside a kerb
const green = islands(shutIn, land.filter((l) => l.kind === 'commercial' || l.kind === 'industrial').map((l) => l.area),
  land.filter((l) => l.kind === 'grass').map((l) => l.area), tiles);
// What stands on the ground (mapped trees, furniture, lamps, signs) keeps clear of the drawn
// carriageways, kerbs, crossings, rails and buildings (packages/protocol/src/street.ts).
type Prop = { id: string; kind: string; p: XZ; a?: number; h?: number; y?: number };
const yaw = (dx: number, dz: number) => Math.round(Math.atan2(dx, dz) * 1000) / 1000;
const MARKED = ['zebra', 'marked', 'uncontrolled', 'traffic_signals'];
const streets = {
  bands: roads.edges.filter((e) => e.drivable && !e.tunnel).map((e) => ({ pts: e.pts, width: e.width, street: e.name ?? e.way })),
  buildings: [...buildingsByTile.values()].flat().filter((bl) => bl.kind !== 'roof' && bl.kind !== 'carport'), // canopies are open below
  railDistance: railNet.distance,
};
// Crossing signs first, on both kerbs: the client draws the zebra where the first one projects
// onto the nearest road, so the crossing zones below are made from where they end up.
const crossingSigns = new Map<string, { props: Prop[]; moved: number; dropped: number }>();
{
  const signGround = new StreetGround({ ...streets, crossings: [] });
  for (const p of osm.points) {
    if (p.tags.highway !== 'crossing' || !MARKED.includes(p.tags.crossing ?? '')) continue;
    const near = nearestEdge(p.p, roads, true, 12);
    if (!near) continue;
    const out = { props: [] as Prop[], moved: 0, dropped: 0 };
    [1, -1].forEach((s, i) => {
      const dx = near.tx * s, dz = near.tz * s, off = near.edge.width / 2 + 0.7, id = `${p.id}${'ab'[i]}`;
      const at = (o: number): XZ => [r2(near.q[0] - dz * o), r2(near.q[1] + dx * o)]; // right of travel
      // at most 0.5 m further out (a side street's rounded corner, a building at the kerb), never
      // along the road, so the zebra stays where it is; no room: the zebra without its sign
      let k = 0;
      while (k <= 2 && !signGround.ok(...at(off + k * 0.25), { crossingOk: true })) k++;
      if (k <= 2) out.props.push({ id, kind: 'crossing', p: at(off + k * 0.25), a: yaw(-dx, -dz) });
      else out.props.push({ id, kind: 'zebra', p: at(off) });
      if (k > 2) out.dropped++; else if (k) out.moved++;
      if (k && process.env.PLACE_LOG) console.log(`  crossing ${id}: ${signGround.why(...at(off), { crossingOk: true }).join('+')} -> ${k <= 2 ? `${k * 0.25} m further out` : 'sign dropped, zebra kept'}`);
    });
    crossingSigns.set(p.id, out);
  }
}
const ground = new StreetGround({
  ...streets,
  crossings: [...osm.points.filter((p) => p.tags.highway === 'crossing').map((p) => p.p), ...[...crossingSigns.values()].map((c) => c.props[0].p)],
});
// Point amenities that stand in the street (the rest are shops and services inside buildings).
const STANDING = new Set(['bench', 'waste_basket', 'bicycle_parking', 'bus_stop', 'parcel_locker', 'clock', 'post_box',
  'recycling', 'vending_machine', 'drinking_water', 'telephone']);
type Moves = { moved: number; dropped: number };
const moves = () => ({ trees: { moved: 0, dropped: 0 } as Moves, scatter: { moved: 0, dropped: 0 } as Moves, props: { moved: 0, dropped: 0 } as Moves });
const totals = moves();
/** ground.place, counted: the new point, or null when dropped. */
function settle(p: XZ, m: Moves, crossingOk = false, what = ''): XZ | null {
  const q = ground.place(p, { crossingOk });
  if (!q) m.dropped++;
  else if (q !== p) m.moved++;
  if (q !== p && process.env.PLACE_LOG) {
    const d = q ? Math.hypot(q[0] - p[0], q[1] - p[1]).toFixed(2) + ' m' : 'dropped';
    console.log(`  ${what} at ${p[0].toFixed(1)},${p[1].toFixed(1)}: ${ground.why(p[0], p[1], { crossingOk }).join('+')} -> ${d}`);
  }
  return q;
}
// Always computed (it also attaches address-node addresses to buildings); written on full builds.
const index = buildAddressIndex(osm, [...buildingsByTile.values()].flat(), roads);
if (all) {
  writeFileSync(area.addressesFile, writeLines({ generated: 'tools/pipeline - do not edit', osm: osmStamp,
    note: 'x/z = the address point; sx/sz/yaw = where to stand on the pavement, facing it; b = building id' }, index));
  console.log(`addresses: ${index.addresses.length}, streets: ${index.streets.length}, places: ${index.places.length} -> ${area.addressesFile}`);
}

if (all) {
  writeFileSync(area.roadsFile, writeLines({
    generated: 'tools/pipeline - do not edit', osm: osmStamp,
    note: 'Road graph in world metres (see packages/protocol/src/grid.ts). Edges point in the driving direction when oneway.',
  }, { nodes: roads.nodes, edges: roads.edges }));
  console.log(`roads: ${roads.nodes.length} nodes, ${roads.edges.length} edges -> ${area.roadsFile}`);
}

/** The ground as the tiles have it under the streets: a height every TERRAIN_STEP metres, straight between them. */
const drawn = (x: number, z: number): number => {
  const i = Math.floor(x / TERRAIN_STEP), j = Math.floor(z / TERRAIN_STEP), u = x / TERRAIN_STEP - i, v = z / TERRAIN_STEP - j;
  const at = (a: number, b: number) => railNet.grade(a * TERRAIN_STEP, b * TERRAIN_STEP, dem.height(a * TERRAIN_STEP, b * TERRAIN_STEP));
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
};
const grades = gradeRoads(roads, osm.ways.filter((w) => ['rail', 'light_rail', 'narrow_gauge'].includes(w.tags.railway ?? '')).map((w) => w.pts), dem, railNet.top, drawn);
// the streets lie even on the measured ground (road-bed.ts); Copernicus has nothing so small to even out
const waters = land.filter((l) => l.kind === 'water').map((l) => l.area.outer).map((ring) => ({ ring,
  x0: Math.min(...ring.map((p) => p[0])) - 6, x1: Math.max(...ring.map((p) => p[0])) + 6, z0: Math.min(...ring.map((p) => p[1])) - 6, z1: Math.max(...ring.map((p) => p[1])) + 6 }));
const houses = [...buildingsByTile].flatMap(([id, l]) => l.map((b) => ({ footprint: b.footprint, base: b.base, hand: existsSync(join(TILES, id, 'buildings', b.id)) })));
// a tunnel's trench doesn't go on under the street over it (tunnel-cover.ts): that comes first, the streets are evened out on it
const cover = dem.source === 'lantmateriet' ? tunnelCover({ edges: roads.edges, height: (x, z) => dem.height(x, z), graded: new Set(grades.keys()), houses }) : (_x: number, _z: number, h: number) => h;
const covered = (x: number, z: number) => cover(x, z, dem.height(x, z));
const bed = dem.source === 'lantmateriet' ? roadBed({
  roads, height: covered, graded: new Set(grades.keys()),
  houses,
  fixed: GROUND_FIXES,
  tight: (x, z) => railNet.distance(x, z) < 12 || waters.some((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && outside(x, z, w.ring) < 6),
  bounds: { minX: grid.area.txMin * grid.tileSize, maxX: (grid.area.txMax + 1) * grid.tileSize, minZ: -(grid.area.tyMax + 1) * grid.tileSize, maxZ: -grid.area.tyMin * grid.tileSize },
}) : (_x: number, _z: number, h: number) => h;
const groundAt = (x: number, z: number) => railNet.grade(x, z, bed(x, z, covered(x, z)));
const fmt = (m: Moves) => `${m.moved} moved, ${m.dropped} dropped`;
for (const t of tiles) {
  const id = tileId(t.tx, t.ty);
  const m = moves();
  const tile = buildTile(t, id, m);
  const dir = join(TILES, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'tile.gen.json'), tile);
  const changed = (['trees', 'scatter', 'props'] as const).filter((k) => m[k].moved || m[k].dropped);
  for (const k of ['trees', 'scatter', 'props'] as const) { totals[k].moved += m[k].moved; totals[k].dropped += m[k].dropped; }
  console.log(`tile ${id}: ${(buildingsByTile.get(id) ?? []).length} buildings`
    + (changed.length ? `; out of the road: ${changed.map((k) => `${k === 'trees' ? 'mapped trees' : k === 'scatter' ? 'scatter trees' : 'props'} ${fmt(m[k])}`).join(', ')}` : ''));
}
console.log(`out of the road, all tiles: mapped trees ${fmt(totals.trees)}; scatter trees ${fmt(totals.scatter)}; props ${fmt(totals.props)}`);

function buildTile(t: TileCoord, id: string, m: ReturnType<typeof moves>): string {
  const b: Rect = tileBounds(t.tx, t.ty);
  const n = Math.round(grid.tileSize / TERRAIN_STEP) + 1;
  const heights: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)  // row j runs west->east, rows north->south
    heights.push(r2(groundAt(b.minX + i * TERRAIN_STEP, b.minZ + j * TERRAIN_STEP)));

  // Bridges / tunnels and their approaches carry h: absolute road-surface height per point
  // (see grade.ts); a partly graded approach edge is split into graded and plain pieces.
  const roadPieces: object[] = [];
  for (const e of roads.edges) {
    if (!bboxHits(e.pts, b, e.width + SEAM_REACH)) continue;
    const gr = grades.get(e.id);
    // A street's carriageway and pavements reach beyond its centre line: a tile gets every piece
    // that comes within that reach (plus junction fillets) of it, not only the pieces whose centre
    // line is inside, or a street along or across a tile edge loses a side or ends in a kerb across
    // the road (Södra Parkgatan at the +0_+0 / +0_-1 seam). The client draws only inside its own
    // tile. Graded pieces (bridges, ramps) are drawn whole, so they stay clipped to the tile.
    const reach = e.drivable ? e.width / 2 + SEAM_REACH : 0;
    for (const run of gr ? gradeRuns(gr) : [{ pts: e.pts }]) for (const pts of clipPolyline(run.pts, run.h ? b : grow(b, reach))) {
      const piece: Record<string, unknown> = { edge: e.id, kind: e.kind, width: e.width, lanes: e.lanes, pts };
      if (run.h) piece.h = heightsAlong({ pts: run.pts, h: run.h }, pts);
      if (e.oneway) piece.oneway = true;
      if (e.roundabout) piece.roundabout = true;
      if (e.sidewalk) piece.sidewalk = e.sidewalk;
      if (e.noPave) piece.noPave = e.noPave;
      if (e.parking) piece.parking = e.parking;
      if (e.unmarked) piece.unmarked = true;
      if (e.name) piece.name = e.name;
      if (e.layer) piece.layer = e.layer;
      if (e.bridge) piece.bridge = true;
      if (e.tunnel) piece.tunnel = true;
      if (e.surface) piece.surface = e.surface;
      roadPieces.push(piece);
    }
  }

  const rails: object[] = [];
  for (const w of osm.ways) {
    const k = w.tags.railway;
    if (!k || !['rail', 'light_rail', 'narrow_gauge', 'platform'].includes(k) || !bboxHits(w.pts, b, 5)) continue;
    if (k === 'platform') continue; // platforms are areas below
    for (const pts of clipPolyline(w.pts, b)) rails.push({ way: w.id, kind: k, pts });
  }

  const areas: object[] = [];
  const order = (k: string) => LAND_ORDER.indexOf(k as never);
  const landHere = land.filter(({ area }) => bboxHits(area.outer, b, 0))
    .sort((p, q) => order(p.kind) - order(q.kind) || (p.area.id < q.area.id ? -1 : 1));
  for (const { area, kind } of landHere) {
    const ring = clipPolygon(cleanRing(area.outer), b);
    if (ring.length < 3) continue;
    const holes = area.holes.map((h) => clipPolygon(cleanRing(h, false), b)).filter((h) => h.length > 2);
    areas.push(holes.length ? { id: area.id, kind, ring, holes } : { id: area.id, kind, ring });
  }
  // frontage paving (drawn as pavement by the client, owned by its street for the slab direction)
  const frontHere = [...frontage, ...gaps].filter((fr) => bboxHits(fr.ring, b, 0) && !tunnelEdge(fr.road) && !fr.ring.some(([x, z]) => inTunnel(x, z)));
  for (const fr of frontHere) {
    const ring = clipPolygon(fr.ring, b), holes = ('holes' in fr ? fr.holes as XZ[][] : []).map((h) => clipPolygon(h, b)).filter((h) => h.length > 2);
    if (ring.length > 2) areas.push({ id: fr.id, kind: 'paved', ...(fr.road ? { road: fr.road } : {}), ...(fr.level !== 'pavement' ? { level: fr.level } : {}), ring, ...(holes.length ? { holes } : {}) });
  }
  for (const g of green) if (bboxHits(g.ring, b, 0)) {
    const ring = clipPolygon(g.ring, b), holes = g.holes.map((h) => clipPolygon(h, b)).filter((h) => h.length > 2);
    if (ring.length > 2) areas.push({ id: g.id, ...(ISLANDS_PAVED.some((o) => pointInRing(g.ring[0], o.ring)) ? { kind: 'paved' } : { kind: 'verge', kerb: true }), ring, ...(holes.length ? { holes } : {}) });
  }
  // surfaces OSM lacks as areas (area-fixes.ts): the bus terminal's apron and islands
  const fixHere = AREA_FIXES.filter((f) => bboxHits(f.ring, b, 0) && clipPolygon(f.ring, b).length > 2);
  for (const f of fixHere) {
    // a little past the tile's edge: the client draws its own part, with no kerb along the edge
    const past = grow(b, 8), whole = f.level === 'median', ring = whole ? f.ring : clipPolygon(f.ring, past);
    if (ring.length < 3 || (whole && !(f.ring[0][0] >= b.minX && f.ring[0][0] < b.maxX && f.ring[0][1] > b.minZ && f.ring[0][1] <= b.maxZ))) continue;
    const holes = (f.holes ?? []).map((h) => clipPolygon(h, past)).filter((h) => h.length > 2);
    areas.push({ id: f.id, kind: f.kind, ...(f.level ? { level: f.level } : {}), ...(f.surface ? { surface: f.surface } : {}), ...(f.kerb === false ? { kerb: false } : {}), ring, ...(holes.length ? { holes } : {}) });
  }
  // railway platforms as raised areas
  for (const a of osm.areas) if (a.tags.railway === 'platform' && bboxHits(a.outer, b, 0)) {
    const ring = clipPolygon(cleanRing(a.outer), b);
    if (ring.length < 3) continue;
    // the surface height at each corner: the nearest track's rail top + PLATFORM_TOP
    const top = ring.map(([x, z]) => railNet.top(x, z));
    // land[k]: the edge ring[k] -> ring[k+1] faces away from the tracks (a side platform's town
    // side), where the client lays a level apron over the ground the 5 m terrain grid can't shape
    const ccw = ring.reduce((s, p, k) => s + p[0] * ring[(k + 1) % ring.length][1] - ring[(k + 1) % ring.length][0] * p[1], 0) > 0;
    const land = ring.map((p, k) => {
      const q = ring[(k + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
      if (L < 2) return false;
      const s = ccw ? 1 : -1, ox = (dz / L) * s, oz = (-dx / L) * s, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      return railNet.distance(mx + ox * 3, mz + oz * 3) > railNet.distance(mx, mz) + 2;
    });
    areas.push({ id: a.id, kind: 'platform', ring, ...(top.every(Number.isFinite) ? { top: top.map((y) => r2(y + PLATFORM_TOP)), land } : {}) });
  }

  const buildings = (buildingsByTile.get(id) ?? []).slice().sort((p, q) => (p.id < q.id ? -1 : 1));

  // Trees: [x, z, scale, hint]. hint tells the client which species mix to draw:
  //   f/fb/fn = forest scatter (mixed / broadleaved / needleleaved forest), t/tb/tn = mapped tree
  //   (unknown / broadleaved / needleleaved leaf_type), g = garden scatter, p = park scatter.
  const trees: [number, number, number, string][] = [];
  const inTile = (p: XZ) => !sunk(p) && p[0] >= b.minX && p[0] < b.maxX && p[1] > b.minZ && p[1] <= b.maxZ;
  for (const p of osm.points) if (p.tags.natural === 'tree' && inTile(p.p)) {
    const lt = p.tags.leaf_type, ht = parseFloat(p.tags.height ?? '');
    const hint = lt === 'broadleaved' ? 'tb' : lt === 'needleleaved' ? 'tn' : 't';
    const scale = Number.isFinite(ht) && ht > 0 ? Math.round(Math.min(1.6, Math.max(0.35, ht / 11)) * 100) / 100 : 1;
    const q = settle(p.p, m.trees, false, `tree ${p.id}`);
    if (q) trees.push([q[0], q[1], scale, hint]);
  }
  const rnd = seeded(`trees:${id}`);
  const blockers = buildings.map((x) => x.footprint);
  for (const { area, kind } of landHere) {
    if (kind !== 'forest') continue;
    const lt = area.tags.leaf_type;
    const hint = lt === 'broadleaved' ? 'fb' : lt === 'needleleaved' ? 'fn' : 'f';
    const step = 7;
    for (let x = b.minX + step / 2; x < b.maxX; x += step) for (let z = b.minZ + step / 2; z < b.maxZ; z += step) {
      const p: XZ = [r2(x + (rnd() - 0.5) * step * 0.9), r2(z + (rnd() - 0.5) * step * 0.9)];
      const scale = Math.round((0.7 + rnd() * 0.6) * 100) / 100;
      if (sunk(p) || !pointInRing(p, area.outer) || area.holes.some((h) => pointInRing(p, h))) continue;
      if (blockers.some((r) => pointInRing(p, r)) || nearRoad(p, roads, 2) || railNet.distance(p[0], p[1]) < 9) continue;
      if (!ground.ok(p[0], p[1])) { m.scatter.dropped++; continue; }
      trees.push([p[0], p[1], scale, hint]);
    }
  }
  // Sparse garden trees in villa areas and park trees, where OSM maps (almost) none.
  for (const { area, kind } of landHere) {
    const park = kind === 'grass' && (area.tags.leisure === 'park' || area.tags.landuse === 'village_green');
    if (kind !== 'residential' && !park) continue;
    const step = park ? 16 : 13, keep = park ? 0.3 : 0.4;
    const grnd = seeded(`garden:${id}:${area.id}`);
    for (let x = b.minX + step / 2; x < b.maxX; x += step) for (let z = b.minZ + step / 2; z < b.maxZ; z += step) {
      const p: XZ = [r2(x + (grnd() - 0.5) * step * 0.9), r2(z + (grnd() - 0.5) * step * 0.9)];
      const scale = Math.round((0.55 + grnd() * 0.5) * 100) / 100;
      if (grnd() > keep || !inTile(p)) continue;
      if (!pointInRing(p, area.outer) || area.holes.some((h) => pointInRing(p, h))) continue;
      if (landHere.some((o) => o.kind !== kind && o.kind !== 'residential' && o.kind !== 'grass' && pointInRing(p, o.area.outer))) continue;
      if (nearBuilding(p, buildings, 4) || nearRoad(p, roads, 3.5) || railNet.distance(p[0], p[1]) < 7) continue;
      if (frontHere.some((fr) => pointInRing(p, fr.ring)) || fixHere.some((f) => pointInRing(p, f.ring))) continue;
      if (!ground.ok(p[0], p[1])) { m.scatter.dropped++; continue; }
      trees.push([p[0], p[1], scale, park ? 'p' : 'g']);
    }
  }
  trees.sort((p, q) => p[0] - q[0] || p[1] - q[1]);

  // Street furniture: {id, kind, p, a?, h?}. a = yaw (radians, atan2(dx, dz)) the prop's front
  // faces: lamp arm / sign face / bench seat. Signs mapped on the road centreline are moved to
  // the kerb on the right of the traffic they face. Street lamps are added along town roads.
  // Mapped trees and everything that stands in the street go through ground.place (settle): kept
  // where clear, else moved just out of the road / off the crossing, else dropped.
  const props: Prop[] = [];
  for (const p of osm.points) {
    if (!inTile(p.p)) continue;
    const hw = p.tags.highway;
    const kind = hw === 'street_lamp' ? 'lamp' : hw === 'traffic_signals' ? 'signals'
      : hw === 'stop' ? 'stop' : hw === 'give_way' ? 'give_way' : hw === 'crossing' ? 'crossing'
      : hw === 'bus_stop' ? 'bus_stop' : p.tags.amenity ?? null;
    if (!kind) continue;
    const signs = kind === 'crossing' && crossingSigns.get(p.id);
    if (signs) {
      props.push(...signs.props);
      m.props.moved += signs.moved; m.props.dropped += signs.dropped;
      continue;
    }
    const atCrossing = kind === 'signals' || kind === 'crossing';
    if (kind === 'stop' || kind === 'give_way' || atCrossing) {
      const near = nearestEdge(p.p, roads, true, 12);
      if (!near) {
        const q = settle(p.p, m.props, atCrossing, `${kind} ${p.id}`);
        if (q) props.push({ id: p.id, kind, p: q });
        continue;
      }
      if (kind === 'crossing') continue; // unmarked: no zebra, no sign (marked ones are in crossingSigns)
      // traffic heading for the nearer end of the edge (the junction) sees stop / give way signs
      const dirs = kind === 'stop' || kind === 'give_way' ? [near.toEnd ? 1 : -1] : [1, -1];
      dirs.forEach((s, i) => {
        const dx = near.tx * s, dz = near.tz * s, off = near.edge.width / 2 + 0.7;
        const at = (o: number): XZ => [r2(near.q[0] - dz * o), r2(near.q[1] + dx * o)]; // right of travel
        const q = settle(at(off), m.props, atCrossing, `${kind} ${p.id}`);
        if (q) props.push({ id: dirs.length > 1 ? `${p.id}${'ab'[i]}` : p.id, kind, p: q, a: yaw(-dx, -dz) });
      });
    } else if (kind === 'lamp') {
      const q = settle(p.p, m.props, false, `${kind} ${p.id}`);
      const near = q && nearestEdge(q, roads, true, 15);
      if (q) props.push(near ? { id: p.id, kind, p: q, a: yaw(near.q[0] - q[0], near.q[1] - q[1]), h: 7 } : { id: p.id, kind, p: q, h: 7 });
    } else {
      const q = STANDING.has(kind) ? settle(p.p, m.props, false, `${kind} ${p.id}`) : p.p;
      const near = q && nearestEdge(q, roads, false, 20);
      if (q) props.push(near ? { id: p.id, kind, p: q, a: yaw(near.q[0] - q[0], near.q[1] - q[1]) } : { id: p.id, kind, p: q });
    }
  }
  for (const l of LAMP_FIXES) if (inTile(l.p)) props.push({ id: l.id, kind: 'lamp', p: l.p, a: l.a, h: l.h });
  // on a measured bridge, along both edges, facing the road
  for (const br of BRIDGES) for (const [side, xs, u] of [['n', br.lamps.north, br.across.north - 0.2], ['s', br.lamps.south, br.across.south + 0.2]] as const) xs.forEach((x, i) => {
    const [px, pz] = deckPoint(br, x, u), [qx, qz] = deckPoint(br, x, 0), p: XZ = [r2(px), r2(pz)];
    if (inTile(p)) props.push({ id: `lamp-${br.id}-${side}${i}`, kind: 'lamp', p, a: yaw(qx - px, qz - pz), h: br.lamps.h, y: r2(bridgeHeight(br, x) + 0.13) });
  });
  for (const l of streetLamps().get(id) ?? []) {
    if (LAMPS_LEFT_OUT[l.id] || sunk(l.p)) continue;
    if (ground.ok(l.p[0], l.p[1])) props.push(l);
    else { m.props.dropped++; if (process.env.PLACE_LOG) console.log(`  lamp ${l.id}: ${ground.why(l.p[0], l.p[1]).join('+')} -> dropped`); }
  }
  props.sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));

  // Hedges, fences and walls, clipped to the tile. h = height in metres (tag or default).
  const barriers: object[] = [];
  const BARRIER_H: Record<string, number> = { hedge: 1.4, fence: 1.1, wall: 1.1, retaining_wall: 0.8, guard_rail: 0.75 };
  for (const w of osm.ways) {
    const k = w.tags.barrier;
    if (!k || !(k in BARRIER_H) || BARRIERS_LEFT_OUT[w.id] || !bboxHits(w.pts, b, 1)) continue;
    const hv = parseFloat(w.tags.height ?? '');
    const h = Number.isFinite(hv) && hv > 0.2 && hv < 6 ? hv : BARRIER_H[k];
    for (const pts of clipPolyline(w.pts, b)) {
      const o: Record<string, unknown> = { id: w.id, kind: k, h, pts: pts.map(([x, z]) => [r2(x), r2(z)]) };
      if (w.tags.fence_type) o.type = w.tags.fence_type;
      if (w.tags.material) o.material = w.tags.material;
      if (BARRIER_COLOURS[w.id]) o.colour = BARRIER_COLOURS[w.id].colour;
      barriers.push(o);
    }
  }
  for (const f of BARRIER_FIXES) {
    if (!bboxHits(f.pts, b, 1)) continue;
    for (const pts of clipPolyline(f.pts, b)) barriers.push({ id: f.id, kind: f.kind, h: f.h, ...(f.colour ? { colour: f.colour } : {}), pts: pts.map(([x, z]) => [r2(x), r2(z)]) });
  }

  return writeLines(
    {
      generated: 'tools/pipeline - do not edit', id, tx: t.tx, ty: t.ty, bounds: b, osm: osmStamp, dem: dem.source,
      ...(landformsIn(b).length ? { landforms: landformsIn(b).map((f) => f.name) } : {}),
    },
    {
      terrain: [{ step: TERRAIN_STEP, n, origin: [b.minX, b.minZ], heights }],
      areas, roads: roadPieces, rails, buildings, trees, props, barriers,
    },
  );
}


/** In the cutting down to Köpmantunneln or on its banks: nothing stands there (its tile plants it). */
function sunk(p: XZ) { return inTunnel(p[0], p[1], 5); }

function grow(b: Rect, d: number): Rect {
  return d ? { minX: b.minX - d, maxX: b.maxX + d, minZ: b.minZ - d, maxZ: b.maxZ + d } : b;
}

function bboxHits(pts: XZ[], b: Rect, pad: number) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  return maxX >= b.minX - pad && minX <= b.maxX + pad && maxZ >= b.minZ - pad && minZ <= b.maxZ + pad;
}

function nearRoad(p: XZ, g: RoadGraph, margin: number) {
  for (const e of g.edges) {
    const lim = e.width / 2 + margin;
    for (let i = 0; i < e.pts.length - 1; i++) {
      const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1];
      if (Math.min(ax, bx) - lim > p[0] || Math.max(ax, bx) + lim < p[0] || Math.min(az, bz) - lim > p[1] || Math.max(az, bz) + lim < p[1]) continue;
      if (segDist(p[0], p[1], e.pts[i], e.pts[i + 1]) < lim) return true;
    }
  }
  return false;
}

/** Inside a footprint or within `margin` metres of its outline. */
function nearBuilding(p: XZ, list: GenBuilding[], margin: number) {
  for (const bl of list) {
    const o = bl.obb;
    if (Math.hypot(p[0] - o.cx, p[1] - o.cz) > Math.hypot(o.len, o.wid) / 2 + margin + 1) continue;
    if (pointInRing(p, bl.footprint)) return true;
    if (edgeDist(bl.footprint, p[0], p[1]) < margin) return true;
  }
  return false;
}

var drivableGraph: RoadGraph | undefined;
function nearDrivable(p: XZ, g: RoadGraph, margin: number) {
  drivableGraph ??= { nodes: g.nodes, edges: g.edges.filter((e) => e.drivable && !e.tunnel) };
  return nearRoad(p, drivableGraph, margin);
}

/** Closest point on a road edge: tangent (unit, edge direction) and whether `to` is the nearer end. */
function nearestEdge(p: XZ, g: RoadGraph, drivableOnly: boolean, maxDist: number) {
  let best: { edge: RoadGraph['edges'][number]; q: XZ; tx: number; tz: number; toEnd: boolean } | null = null, bd = maxDist;
  for (const e of g.edges) {
    if (drivableOnly && (!e.drivable || e.tunnel)) continue;
    let along = 0, total = 0;
    for (let i = 0; i < e.pts.length - 1; i++) total += Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1]);
    for (let i = 0; i < e.pts.length - 1; i++) {
      const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      if (Math.min(ax, bx) - bd <= p[0] && Math.max(ax, bx) + bd >= p[0] && Math.min(az, bz) - bd <= p[1] && Math.max(az, bz) + bd >= p[1]) {
        const u = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (L * L)));
        const q: XZ = [ax + u * dx, az + u * dz], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < bd) { bd = d; best = { edge: e, q, tx: dx / L, tz: dz / L, toEnd: along + u * L > total / 2 }; }
      }
      along += L;
    }
  }
  return best;
}

// Street lamps along town roads (OSM maps almost none here): every ~30 m on one side of the
// road, at the kerb, only where there are buildings nearby. Computed once for the whole town so
// spacing does not depend on tile borders; bucketed by tile.
var lampCache: Map<string, { id: string; kind: string; p: XZ; a: number; h: number }[]> | undefined;
function streetLamps() {
  if (lampCache) return lampCache;
  lampCache = new Map();
  const KINDS = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street',
    'primary_link', 'secondary_link', 'tertiary_link']);
  // no street is lit for a shed or a garage of Lantmäteriet's alone (the region's towns were built before this was said)
  const all = [...buildingsByTile.values()].flat().filter((b) => !LIT_BEFORE.has(area.key) || !isOutbuilding(b)).sort((p, q) => (p.id < q.id ? -1 : 1));
  const C = 40, cellOf = (x: number, z: number) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  const bcell = new Map<string, GenBuilding[]>();
  for (const bl of all) { const k = cellOf(bl.obb.cx, bl.obb.cz); if (!bcell.has(k)) bcell.set(k, []); bcell.get(k)!.push(bl); }
  const around = (x: number, z: number) => {
    const out: GenBuilding[] = [];
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(bcell.get(`${cx + i},${cz + j}`) ?? []));
    return out;
  };
  const placed: XZ[] = osm.points.filter((p) => p.tags.highway === 'street_lamp').map((p) => p.p);
  const lcell = new Map<string, XZ[]>();
  const addPlaced = (p: XZ) => { const k = cellOf(p[0], p[1]); if (!lcell.has(k)) lcell.set(k, []); lcell.get(k)!.push(p); };
  placed.forEach(addPlaced);
  const tooClose = (p: XZ, d: number) => {
    const cx = Math.floor(p[0] / C), cz = Math.floor(p[1] / C);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const q of lcell.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < d) return true;
    return false;
  };
  for (const e of roads.edges) {
    if (!KINDS.has(e.kind) || e.bridge || e.tunnel) continue;
    const r = seeded(`lamp:${e.way}`);
    const by = r() < 0.5 ? 1 : -1, seen = LAMP_SIDES[e.way]?.side;
    const [ea, eb] = [e.pts[0], e.pts[e.pts.length - 1]], east = -(eb[1] - ea[1]), south = eb[0] - ea[0];   // where side 1 lies
    const side = seen ? Math.sign({ east, west: -east, south, north: -south }[seen]) || by : by;
    const h = e.width >= 7 || ['primary', 'secondary', 'tertiary'].includes(e.kind) ? 8 : 6;
    const segs: { a: XZ; dx: number; dz: number; L: number }[] = [];
    let total = 0;
    for (let i = 0; i < e.pts.length - 1; i++) {
      const a = e.pts[i], c = e.pts[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L > 0.01) segs.push({ a, dx: (c[0] - a[0]) / L, dz: (c[1] - a[1]) / L, L });
      total += L;
    }
    let k = 0;
    for (let s = 10; s < total - 6; s += 30, k++) {
      let rest = s, sg = segs[0];
      for (const x of segs) { sg = x; if (rest <= x.L) break; rest -= x.L; }
      if (!sg) break;
      const qx = sg.a[0] + sg.dx * rest, qz = sg.a[1] + sg.dz * rest;
      const off = e.width / 2 + 0.9;
      const p: XZ = [r2(qx - sg.dz * off * side), r2(qz + sg.dx * off * side)];
      const near = around(p[0], p[1]);
      if (!near.some((bl) => Math.hypot(bl.obb.cx - p[0], bl.obb.cz - p[1]) < 45)) continue;
      if (nearBuilding(p, near, 1) || tooClose(p, 14) || nearDrivable(p, roads, 0.3)) continue;
      addPlaced(p);
      const t = tileOfWorld(p[0], p[1]), tid = tileId(t.tx, t.ty);
      if (!lampCache.has(tid)) lampCache.set(tid, []);
      lampCache.get(tid)!.push({ id: `lamp-${e.id}-${k}`, kind: 'lamp', p, a: Math.round(Math.atan2(sg.dz * side, -sg.dx * side) * 1000) / 1000, h });
    }
  }
  return lampCache;
}
