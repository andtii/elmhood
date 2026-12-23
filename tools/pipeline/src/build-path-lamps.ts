// town/path-lamps.gen.json: lamps along the paths the map says are lit (path-lamps.ts), from OpenStreetMap's extract (lit=*), the towns'
// road graphs and the tiles that are there.
//   node src/build-path-lamps.ts      (pnpm build-path-lamps; needs the extract: pnpm run fetch extract)
// Run it again when a tile or a road graph with such paths is built anew: pathLamps.test.ts in apps/client/src/world/props says when.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBorder, within } from './border.ts';
import { writeLines } from './lines.ts';
import { loadExtract } from './osm-extract.ts';
import type { XZ } from './osm.ts';
import { TOWN } from './paths.ts';
import { alongPaths, type LitPath } from './path-lamps.ts';
import { standingRoom } from './standing-room.ts';

/** Lit already by lamps of their own: the disc golf course's paths (`lit` in tile +2_-3's discgolf.ts). */
const LIT = new Set(['w299120688', 'w553030145', 'w395180058', 'w395180051', 'w395180042', 'w802866052']);
/** Running tracks in the wood by Liatorp, on gravel: they want a track's wooden posts, not a path's lamps. */
const TRACKS = new Set(['w363019789', 'w363019790']);
const WALKS = /^(footway|cycleway|path|pedestrian|steps)$/, half = 0.12;

type Edge = { way: string; kind: string; width: number; pts: XZ[]; tunnel?: boolean; bridge?: boolean };
const json = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const lit = new Set(loadExtract().cut.ways.flatMap((w) => (w.tags?.lit && w.tags.lit !== 'no' && WALKS.test(w.tags.highway ?? '') ? [`w${w.id}`] : [])));
const border = loadBorder(), { tileAt, room } = standingRoom(true), paths: LitPath[] = [];
for (const f of [join(TOWN, 'roads.gen.json'), ...readdirSync(join(TOWN, 'areas')).sort().map((k) => join(TOWN, 'areas', k, 'roads.gen.json')).filter(existsSync)]) {
  let last: LitPath | null = null;
  for (const e of json<{ edges: Edge[] }>(f).edges) {
    if (!lit.has(e.way) || LIT.has(e.way) || TRACKS.has(e.way) || !WALKS.test(e.kind) || e.tunnel || e.bridge) { last = null; continue; }
    // (a way is cut where others meet it: its pieces are one path)
    const end = last?.way === e.way ? last.pts.at(-1)! : null;
    if (last && end && end[0] === e.pts[0]![0] && end[1] === e.pts[0]![1]) last.pts.push(...e.pts.slice(1));
    else paths.push(last = { way: e.way, width: e.width, pts: [...e.pts] });
  }
}
const have = [...new Set(paths.flatMap((p) => p.pts.flatMap(([x, z]) => [-60, 0, 60].flatMap((i) => [-60, 0, 60].map((j) => tileAt(x + i, z + j))))))].flatMap((t) => t?.props.flatMap((p) => (p.kind === 'lamp' ? [p.p] : [])) ?? []);
const lamps = alongPaths(paths, have, (x, z) => within(border, x, z) && room(x, z, 0, [half, half]));
writeFileSync(join(TOWN, 'path-lamps.gen.json'), writeLines({ note: 'Lamps along the paths the map says are lit (tools/pipeline/src/build-path-lamps.ts): x, z and the way each looks; where along the path is made up. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'] }, { lamps }));
console.log(`path lamps: ${lamps.length} along ${paths.length} pieces of ${new Set(paths.map((p) => p.way)).size} lit paths, ${have.length} street lamps round them -> town/path-lamps.gen.json`);
