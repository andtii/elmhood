// Builds town/line.gen.json: the track graph of the whole line through the region (line.ts), from
// data/raw/line/osm.json (pnpm fetch-line) and the terrain (pnpm fetch dem, pnpm fetch-region dem).
//   node src/build-line.ts            (pnpm build-line)
//   node src/build-line.ts --ground   only its heights, on the line as it is committed: needs no OSM data
// Writes that file, and in the files of the towns' own tracks the heights outside their boxes (rail-seam.ts).
// Deterministic: the same inputs give the same bytes.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadOsm } from './osm.ts';
import { loadDem } from './dem.ts';
import { withGroundFixes } from './ground-fixes.ts';
import { EXTENT_PAD, buildRailNet, regroundLine, type RailEdge } from './rail.ts';
import { areaKey } from './town-tiles.ts';
import { writeLines } from './lines.ts';
import { loadRegion } from './area.ts';
import { LINE_TOWNS, lineRect } from './line.ts';
import { inKommun } from '../../../packages/protocol/src/kommun.ts';
import { meetLine } from './rail-seam.ts';
import { cutRail, loadBorder } from './border.ts';
import { reaches } from './ease.ts';
import { checkRailBridges } from './rail-bridges.ts';

const grid = loadGrid(), f = frame(grid), r = lineRect(loadRegion()), s = grid.tileSize;
// the terrain over the whole line
// and 2 km more: dem.ts takes its window from two corners, and lon/lat lies skewed on the grid, so
// without it the line's far corners (south-east of Liatorp) had no terrain and lay at 0 m
const dem = withGroundFixes(await loadDem({ ...grid, area: { txMin: Math.floor(r.minX / s) - 8, txMax: Math.ceil(r.maxX / s) + 7, tyMin: Math.floor(-r.maxZ / s) - 8, tyMax: Math.ceil(-r.minZ / s) + 7 } }, 'line'));
// the towns whose tracks are built on their own (town/rail.gen.json, town/areas/<key>/rail.gen.json):
// there the line keeps to a town's smoothing, so the two agree (rail.ts, mainChainHeights)
const region = loadRegion(), pad = EXTENT_PAD;
// (a town whose file says `heights: line` took them from the line: build.ts). A town on the new ground that a
// lake on the old still reaches (Diö by Möckeln) counts too: on its old part the line keeps the heights it had,
// and they were smoothed as a town's, so the line round it is smoothed so as well, or it steps where that ends
const ownHeights = (key: string) => { const f = join(TOWN, 'areas', key, 'rail.gen.json'); return existsSync(f) && JSON.parse(readFileSync(f, 'utf8')).heights !== 'line'; };
const held = (t: { minX: number; maxX: number; minZ: number; maxZ: number }) => !!dem.eased && reaches(dem.eased.share, t, 0, 25);
const built = region.towns.filter((t) => t.name === 'Älmhult' || ownHeights(areaKey(t.name)) || (LINE_TOWNS.includes(t.name) && held(t)))
  .map((t) => ({ minX: t.minX - pad, maxX: t.maxX + pad, minZ: t.minZ - pad, maxZ: t.maxZ + pad }));
const out = join(TOWN, 'line.gen.json');
/** The towns' own tracks, where they run on beyond their boxes, on the line's heights. */
function seams(edges: RailEdge[]) {
  for (const t of region.towns) {
    const file = t.name === 'Älmhult' ? join(TOWN, 'rail.gen.json') : join(TOWN, 'areas', areaKey(t.name), 'rail.gen.json');
    if (!LINE_TOWNS.includes(t.name) || !existsSync(file)) continue;
    const { nodes, edges: own, stops, portals, ...head } = JSON.parse(readFileSync(file, 'utf8')), net = meetLine({ nodes, edges: own as RailEdge[] }, edges.map((e) => e.pts), t);
    writeFileSync(file, writeLines(head, { nodes: net.nodes, edges: net.edges, stops, portals }));
  }
}
if (process.argv.includes('--ground')) {
  const { nodes, edges, stops, portals, ...head } = JSON.parse(readFileSync(out, 'utf8'));
  const was = edges as RailEdge[], now = regroundLine({ nodes, edges: was }, dem, built);
  writeFileSync(out, writeLines(head, { nodes: now.nodes, edges: now.edges, stops, portals }));
  seams(now.edges);
  const d = now.edges.flatMap((e, k) => e.pts.map((p, i) => ({ d: p[1] - was[k].pts[i][1], p }))), most = d.reduce((a, b) => (Math.abs(b.d) > Math.abs(a.d) ? b : a));
  console.log(`line: its heights from ${dem.source}: ${d.filter((v) => Math.abs(v.d) > 0.02).length} of ${d.length} points moved, by ${most.d.toFixed(2)} m at most (${most.p[0].toFixed(0)}, ${most.p[2].toFixed(0)})`);
  process.exit(0);
}
const file = join(RAW, 'line', 'osm.json');
const osm = loadOsm(f.lonLatToWorld, file);
const stamp = (JSON.parse(readFileSync(file, 'utf8')).osm3s?.timestamp_osm_base as string) ?? 'unknown';
const border = loadBorder();
checkRailBridges(osm.ways, (x, z) => inKommun(border, x, z));
const first = buildRailNet(osm, dem.eased?.from ?? dem, r, 0, true, built), whole = dem.eased ? regroundLine(first, dem, built) : first;
const net = { ...cutRail(whole.nodes, whole.edges, whole.portals, border), stops: whole.stops.filter((s) => inKommun(border, ...s.a)) };
writeFileSync(out, writeLines({
  generated: 'tools/pipeline - do not edit', osm: stamp,
  note: 'The railway line through the region (line.ts, rail.ts): the same form as rail.gen.json. stops: each station\'s platforms; portals: where it ends, some way past the kommun\'s border.',
}, { nodes: net.nodes, edges: net.edges, stops: net.stops, portals: net.portals }));
seams(net.edges);
console.log(`line: ${net.nodes.length} nodes, ${net.edges.length} edges, ${net.stops.length} stops, ${net.portals.length} portals -> town/line.gen.json`);
