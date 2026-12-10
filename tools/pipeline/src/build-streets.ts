// Writes town/tiles/<id>/streets.gen.json: what is painted on each tile's streets (streets.ts) and
// the signs along them (signs.ts).
//   node src/build-streets.ts      (pnpm build-streets)
// Reads data/raw/osm.json, the road graph's rules (roads.ts), town/buses.json and the committed tiles, so it needs
// neither the terrain nor a rebuild of the tiles. A tile with nothing on it gets no file. Deterministic.
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tileBounds, parseTileId, tileId, tileOfWorld, StreetGround } from '@elmhood/protocol';
import { loadGrid, frame } from './proj.ts';
import { loadOsm, type XZ } from './osm.ts';
import { buildRoadGraph } from './roads.ts';
import { clipPolygon, clipPolyline } from './clip.ts';
import { writeLines } from './lines.ts';
import { RAW, TILES, TOWN } from './paths.ts';
import { signs } from './signs.ts';
import { bays, busStops, cycling, holds, lineDist, lowered } from './streets.ts';

const f = frame(loadGrid());
const osm = loadOsm(f.lonLatToWorld);
const stamp = (JSON.parse(readFileSync(join(RAW, 'osm.json'), 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
const roads = buildRoadGraph(osm);
const ids = readdirSync(TILES).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d)).sort();
const footprints: XZ[][] = [], standing: XZ[] = [], rails: [XZ, XZ][] = [];
// the stop and give-way signs of tile.gen.json are drawn from here instead
const DROPPED = new Set(['stop', 'give_way']);
for (const id of ids) {
  const t = JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8'));
  for (const b of t.buildings) if (b.kind !== 'roof' && b.kind !== 'carport') footprints.push(b.footprint);
  for (const p of t.props) if (!DROPPED.has(p.kind)) standing.push(p.p);
  for (const [x, z] of t.trees) standing.push([x, z]);
  for (const r of t.rails) if (r.kind !== 'platform') for (let i = 0; i + 1 < r.pts.length; i++) rails.push([r.pts[i], r.pts[i + 1]]);
}

const { rows: park, aprons } = bays({ areas: osm.areas.filter((a) => a.tags.amenity === 'parking'), roads: roads.edges, buildings: footprints });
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
  lots: osm.areas.filter((a) => bayCount.has(a.id)).map((area) => ({ area, bays: bayCount.get(area.id)! })) });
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
    bays: park.map((r) => ({ ...r, at: r.at.filter(([x, z]) => of([x, z]) === id) })).filter((r) => r.at.length),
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
const n = park.reduce((s, r) => s + r.at.length, 0);
console.log(`streets: ${hold.filter((h) => h.k === 'yield').length} give way, ${hold.filter((h) => h.k === 'stop').length} stop, ${n} bays in ${park.length} rows, `
  + `${syms.length} symbols, ${lines.length} cycle lines, ${aprons.length} aprons, ${dips.length} lowered kerbs, ${sign.filter((s) => 's' in s).length} signs, ${sign.filter((s) => 'names' in s).length} corners with street names -> ${files} tiles' streets.gen.json`);
