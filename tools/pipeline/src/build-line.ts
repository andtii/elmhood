// Builds town/line.gen.json: the track graph of the whole line through the region (line.ts), from
// data/raw/line/osm.json (pnpm fetch-line) and the terrain (pnpm fetch dem, pnpm fetch-region dem).
//   node src/build-line.ts   (pnpm build-line)
// Writes ONLY that file. Deterministic: the same inputs give the same bytes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadOsm } from './osm.ts';
import { loadDem } from './dem.ts';
import { withGroundFixes } from './ground-fixes.ts';
import { buildRailNet } from './rail.ts';
import { writeLines } from './lines.ts';
import { loadRegion } from './area.ts';
import { lineRect } from './line.ts';

const grid = loadGrid(), f = frame(grid), r = lineRect(loadRegion()), s = grid.tileSize;
const file = join(RAW, 'line', 'osm.json');
const osm = loadOsm(f.lonLatToWorld, file);
const stamp = (JSON.parse(readFileSync(file, 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
// the terrain over the whole line (loadDem pads it)
const dem = withGroundFixes(await loadDem({ ...grid, area: { txMin: Math.floor(r.minX / s), txMax: Math.ceil(r.maxX / s) - 1, tyMin: Math.floor(-r.maxZ / s), tyMax: Math.ceil(-r.minZ / s) - 1 } }));
const net = buildRailNet(osm, dem, r, 0, true);
const out = join(TOWN, 'line.gen.json');
writeFileSync(out, writeLines({
  generated: 'tools/pipeline - do not edit', osm: stamp,
  note: 'The railway line through the region (line.ts, rail.ts): the same form as rail.gen.json. stops: each station\'s platforms; portals: where it leaves the region.',
}, { nodes: net.nodes, edges: net.edges, stops: net.stops, portals: net.portals }));
console.log(`line: ${net.nodes.length} nodes, ${net.edges.length} edges, ${net.stops.length} stops, ${net.portals.length} portals -> town/line.gen.json`);
