// Builds town/line.gen.json: the track graph of the whole line through the region (line.ts), from
// data/raw/line/osm.json (pnpm fetch-line) and the terrain (pnpm fetch dem, pnpm fetch-region dem).
//   node src/build-line.ts   (pnpm build-line)
// Writes ONLY that file. Deterministic: the same inputs give the same bytes.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadOsm } from './osm.ts';
import { loadDem } from './dem.ts';
import { withGroundFixes } from './ground-fixes.ts';
import { EXTENT_PAD, buildRailNet } from './rail.ts';
import { areaKey } from './town-tiles.ts';
import { writeLines } from './lines.ts';
import { loadRegion } from './area.ts';
import { lineRect } from './line.ts';

const grid = loadGrid(), f = frame(grid), r = lineRect(loadRegion()), s = grid.tileSize;
const file = join(RAW, 'line', 'osm.json');
const osm = loadOsm(f.lonLatToWorld, file);
const stamp = (JSON.parse(readFileSync(file, 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
// the terrain over the whole line
// and 2 km more: dem.ts takes its window from two corners, and lon/lat lies skewed on the grid, so
// without it the line's far corners (south-east of Liatorp) had no terrain and lay at 0 m
const dem = withGroundFixes(await loadDem({ ...grid, area: { txMin: Math.floor(r.minX / s) - 8, txMax: Math.ceil(r.maxX / s) + 7, tyMin: Math.floor(-r.maxZ / s) - 8, tyMax: Math.ceil(-r.minZ / s) + 7 } }, 'line'));
// the towns whose tracks are built on their own (town/rail.gen.json, town/areas/<key>/rail.gen.json):
// there the line keeps to a town's smoothing, so the two agree (rail.ts, mainChainHeights)
const region = loadRegion(), pad = EXTENT_PAD;
// (a town whose file says `heights: line` took them from the line: build.ts)
const ownHeights = (key: string) => { const f = join(TOWN, 'areas', key, 'rail.gen.json'); return existsSync(f) && JSON.parse(readFileSync(f, 'utf8')).heights !== 'line'; };
const built = region.towns.filter((t) => t.name === 'Älmhult' || ownHeights(areaKey(t.name)))
  .map((t) => ({ minX: t.minX - pad, maxX: t.maxX + pad, minZ: t.minZ - pad, maxZ: t.maxZ + pad }));
const net = buildRailNet(osm, dem, r, 0, true, built);
const out = join(TOWN, 'line.gen.json');
writeFileSync(out, writeLines({
  generated: 'tools/pipeline - do not edit', osm: stamp,
  note: 'The railway line through the region (line.ts, rail.ts): the same form as rail.gen.json. stops: each station\'s platforms; portals: where it leaves the region.',
}, { nodes: net.nodes, edges: net.edges, stops: net.stops, portals: net.portals }));
console.log(`line: ${net.nodes.length} nodes, ${net.edges.length} edges, ${net.stops.length} stops, ${net.portals.length} portals -> town/line.gen.json`);
