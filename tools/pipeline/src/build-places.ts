// Writes town/places.gen.json: the town's shops, cafés, schools, churches ... with their opening
// hours, buildings and doors (places.ts).
//   node src/fetch.ts places && node src/build-places.ts      (pnpm fetch places, pnpm build-places)
//   node src/fetch.ts --area Diö places && node src/build-places.ts --area Diö   a town of the region:
//   its own raw data, tiles and roads, into town/areas/<key>/places.gen.json (area.ts)
// Reads data/raw/places.json (OpenStreetMap) and the committed tiles and roads, so it needs neither
// the terrain nor a rebuild of the tiles; a place in a hand-detailed building gets one of the doors
// that building has (hand-doors.ts). Deterministic.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadGrid, frame } from './proj.ts';
import { centroid, type Tags, type XZ } from './osm.ts';
import { ROOT, TILES } from './paths.ts';
import { areaArg, areaTileIds, loadRegion, resolveArea } from './area.ts';
import { readdirSync } from 'node:fs';
import { buildPlaces, type PlaceBuilding, type PlaceSource } from './places.ts';
import { writeLines } from './lines.ts';
import { handDoors } from './hand-doors.ts';

type Geom = { lat: number; lon: number }[];
type Raw = { type: string; id: number; tags?: Tags; lat?: number; lon?: number; geometry?: Geom;
  members?: { type: string; role: string; geometry?: Geom }[] };

const area = resolveArea(areaArg(process.argv.slice(2)).name, loadGrid(), loadRegion());
const grid = area.grid, f = frame(grid);
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const raw = read(join(area.raw, 'places.json')) as { elements: Raw[]; osm3s?: { timestamp_osm_base?: string } };

const buildings: PlaceBuilding[] = [];
for (const id of areaTileIds(area, loadRegion(), readdirSync(TILES))) {
  for (const b of read(join(TILES, id, 'tile.gen.json')).buildings) buildings.push({ ...b, tile: id });
}

const ringOf = (g: Geom): XZ[] => g.map((p) => f.lonLatToWorld(p.lon, p.lat));
const sources: PlaceSource[] = [], entrances: XZ[] = [];
for (const e of raw.elements) {
  if (!e.tags) continue;
  const id = e.type[0] + e.id;
  if (e.type === 'node') {
    const p = f.lonLatToWorld(e.lon!, e.lat!);
    if (e.tags.entrance && !/^(home|garage|emergency|service|no)$/.test(e.tags.entrance)) entrances.push(p);
    sources.push({ id, tags: e.tags, p });
    continue;
  }
  const g = e.geometry ?? e.members?.find((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)?.geometry;
  if (!g || g.length < 3) continue;
  const ring = ringOf(g), c = centroid(ring.slice(0, -1));
  sources.push({ id, tags: e.tags, p: [Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100], ring });
}

const s = grid.tileSize, a = grid.area;
const inArea = ([x, z]: XZ) => x >= a.txMin * s && x < (a.txMax + 1) * s && z > -(a.tyMax + 1) * s && z <= -a.tyMin * s;
const build = (doors?: Awaited<ReturnType<typeof handDoors>>) => buildPlaces(sources, buildings, read(area.roadsFile).edges, entrances, inArea, doors);
const places = build(await handDoors(new Set(build().map((p) => p.b!))));
writeFileSync(area.placesFile, writeLines({
  generated: 'tools/pipeline - do not edit', osm: raw.osm3s?.timestamp_osm_base ?? 'unknown',
  licence: '© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)',
  note: 'Places and their opening hours (packages/protocol/src/places.ts). b = building id; door = the point on its wall and the normal out of it; guessed: usual hours for the kind, OSM has none; website: its own site (OSM, or place-websites.ts).',
}, { places }));
const n = (k: (p: (typeof places)[number]) => unknown) => places.filter(k).length;
console.log(`places: ${places.length} (${n((p) => p.b)} in a building, ${n((p) => p.door)} with a door, ${n((p) => !p.guessed)} with known hours, ${n((p) => p.website)} with a website) -> ${relative(ROOT, area.placesFile)}`);
// the client's files that the buildings import keep timers going
process.exit(0);
