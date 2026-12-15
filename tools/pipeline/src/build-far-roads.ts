// The roads beyond the towns' tiles for the light ground (far-roads.ts): from the towns' road graphs
// (town/roads.gen.json, town/areas/*/roads.gen.json: where the cars drive) and the region's OSM
// (data/raw/region, pnpm run fetch-region, or only its roads: pnpm run fetch-region roads): its bigger roads everywhere, every road near a town.
// Written to town/far/r<bx>_<by>.json, one per far block that has any (committed: the raw data
// isn't). Deterministic: the same data give the same bytes.
//   node src/build-far-roads.ts [<px>_<py> ... | --new]   all blocks, only these, or only those with no file yet
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadOsm } from './osm.ts';
import { buildRoadGraph } from './roads.ts';
import type { Region } from './region.ts';
import { cutRoads, farPieces, loadBorder, wanted } from './border.ts';
import { farRoads, type FarRoad, type RoadLine } from './far-roads.ts';
import { decksFile, judgeBridges } from './far-bridges.ts';

/** The region's roads drawn everywhere out there; the rest only within NEAR m of a town's tiles. */
const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
export const NEAR = 600;

if (import.meta.main) {
  const root = join(import.meta.dirname, '../../..');
  const file = (k: string, list: FarRoad[]) => JSON.stringify({ note: 'Roads beyond the towns\' tiles in this far block: tools/pipeline/src/build-far-roads.ts. Never by hand.', roads: list }) + '\n';
  // --bridges: judge the bridges of the files there are again (far-bridges.ts), without the region's raw data
  if (process.argv.includes('--bridges')) {
    const blocks = new Map<string, FarRoad[]>();
    for (const n of readdirSync(join(root, 'town/far'))) if (/^r-?\d+_-?\d+\.json$/.test(n)) blocks.set(n.slice(1, -5), (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads);
    const count = await judgeBridges(blocks, root);
    for (const [k, list] of blocks) writeFileSync(join(root, 'town/far', `r${k}.json`), file(k, list));
    writeFileSync(join(root, 'town/far/decks.json'), decksFile(blocks));
    console.log(`bridges: ${JSON.stringify(count)}`);
    process.exit(0);
  }
  const want = wanted(process.argv, (id) => join(root, 'town/far', `r${id}.json`));
  const region: Region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8'));
  const tiles = new Set(readdirSync(join(root, 'town/tiles')).filter((d) => existsSync(join(root, 'town/tiles', d, 'tile.gen.json'))));
  const id = (tx: number, ty: number) => `${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}`;
  const inTile = (tx: number, ty: number) => tiles.has(id(tx, ty));
  // how near a town's tiles a point is, within NEAR (in whole tiles: a tile's own square and those round it)
  const reach = Math.ceil(NEAR / 250);
  const nearTown = (x: number, z: number) => {
    const tx = Math.floor(x / 250), ty = Math.floor(-z / 250);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (tiles.has(id(tx + dx, ty + dy))) return true;
    return false;
  };
  // the towns' graphs, Älmhult's first, then the region's towns by name
  const towns: RoadLine[] = [];
  const graphs = [join(root, 'town/roads.gen.json'), ...readdirSync(join(root, 'town/areas')).sort().map((a) => join(root, 'town/areas', a, 'roads.gen.json'))];
  for (const f of graphs) if (existsSync(f)) towns.push(...(JSON.parse(readFileSync(f, 'utf8')) as { edges: RoadLine[] }).edges);
  // the region's, piece by piece (a way in two pieces is one road: far-roads.ts keeps the first)
  const f = frame(loadGrid()), regionLines: RoadLine[] = [];
  let pieces = 0;
  for (const p of farPieces(region, loadBorder())) {
    if (!want(p.id)) continue;
    // the piece's whole data, or only its roads (pnpm run fetch-region roads)
    const whole = join(RAW, 'region', `osm_${p.id}.json`), only = join(RAW, 'region', `roads_${p.id}.json`);
    const raw = existsSync(whole) ? whole : only;
    if (!existsSync(raw)) { console.log(`roads ${p.id}: not fetched yet`); continue; }
    pieces++;
    for (const e of buildRoadGraph(loadOsm(f.lonLatToWorld, raw)).edges) {
      if (MAJOR.has(e.kind) || e.pts.some(([x, z]) => nearTown(x, z))) regionLines.push(e);
    }
  }
  const border = loadBorder(), blocks = new Map([...farRoads(towns, regionLines, inTile)].map(([k, list]) => [k, cutRoads(list, border)] as const).filter(([k, list]) => list.length && want(k)));
  // the other blocks as they are
  for (const n of readdirSync(join(root, 'town/far'))) { const k = /^r(-?\d+_-?\d+)\.json$/.exec(n)?.[1]; if (k && !want(k)) blocks.set(k, (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads); }
  // what each bridge is on the light ground, judged once here (far-bridges.ts)
  console.log(`bridges: ${JSON.stringify(await judgeBridges(blocks, root))}`);
  // the far blocks there are: a road beyond the region has nowhere to be drawn
  const far = new Set(readdirSync(join(root, 'town/far')).filter((n) => /^f-?\d+_-?\d+\.bin$/.test(n)).map((n) => n.slice(1, -4)));
  let bytes = 0, files = 0, roads = 0;
  for (const n of readdirSync(join(root, 'town/far'))) if (/^r-?\d+_-?\d+\.json$/.test(n) && !blocks.has(n.slice(1, -5))) console.log(`roads: ${n} has no roads now (left; remove it by hand)`);
  for (const [k, list] of [...blocks].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!far.has(k)) continue;
    const text = file(k, list);
    writeFileSync(join(root, 'town/far', `r${k}.json`), text);
    bytes += text.length; files++; roads += list.length;
  }
  writeFileSync(join(root, 'town/far/decks.json'), decksFile(blocks));
  console.log(`roads: ${towns.length} edges of the towns' graphs, ${regionLines.length} of the region's (${pieces} pieces) -> ${roads} roads in ${files} blocks, ${(bytes / 1024).toFixed(0)} kB -> town/far/r*.json`);
}
