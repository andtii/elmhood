// Writes town/tiles/<id>/streets.gen.json: what is painted on each tile's streets (streets.ts).
//   node src/build-streets.ts      (pnpm build-streets)
// Reads data/raw/osm.json, the road graph's rules (roads.ts), town/buses.json and the committed tiles, so it needs
// neither the terrain nor a rebuild of the tiles. A tile with nothing on it gets no file. Deterministic.
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tileBounds, parseTileId, tileId, tileOfWorld } from '@elmhood/protocol';
import { loadGrid, frame } from './proj.ts';
import { loadOsm, type XZ } from './osm.ts';
import { buildRoadGraph } from './roads.ts';
import { clipPolygon, clipPolyline } from './clip.ts';
import { writeLines } from './lines.ts';
import { RAW, TILES, TOWN } from './paths.ts';
import { bays, busStops, cycling, holds, lowered } from './streets.ts';

const f = frame(loadGrid());
const osm = loadOsm(f.lonLatToWorld);
const stamp = (JSON.parse(readFileSync(join(RAW, 'osm.json'), 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
const roads = buildRoadGraph(osm);
const ids = readdirSync(TILES).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d)).sort();
const footprints: XZ[][] = [];
for (const id of ids) for (const b of JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8')).buildings) {
  if (b.kind !== 'roof' && b.kind !== 'carport') footprints.push(b.footprint);
}

const { rows: park, aprons } = bays({ areas: osm.areas.filter((a) => a.tags.amenity === 'parking'), roads: roads.edges, buildings: footprints });
const hold = holds(roads, osm.points, osm.ways);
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
  + `${syms.length} symbols, ${lines.length} cycle lines, ${aprons.length} aprons, ${dips.length} lowered kerbs -> ${files} tiles' streets.gen.json`);
