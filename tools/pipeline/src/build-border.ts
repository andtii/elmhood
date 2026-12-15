// Cuts the committed files at the border of Älmhults kommun (border.ts): the far blocks (town/far) that nobody
// sees from inside it, the roads and houses farther out than BEYOND, every name outside, and the railway
// (town/line.gen.json) some way past it. Needs no raw data, and run again it changes nothing. The other builds
// go by the same rules, so a rebuild gives the same cut.
//   pnpm build-border        then pnpm build-lakes, pnpm build-links
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeMid, encodeMid } from '../../../apps/client/src/world/mid/format.ts';
import { loadRegion } from './area.ts';
import { BEYOND, cutRail, cutRoads, farPieces, loadBorder, within } from './border.ts';
import { decksFile } from './far-bridges.ts';
import type { FarRoad } from './far-roads.ts';
import { writeLines } from './lines.ts';
import { TOWN } from './paths.ts';
import { clipTrails, trailsJson, type TrailsFile } from './trails.ts';

const FAR = join(TOWN, 'far'), k = loadBorder(), blocks = new Set(farPieces(loadRegion(), k).map((p) => p.id));
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const roads = new Map<string, FarRoad[]>(), count = { blocks: 0, files: 0, houses: 0, boxes: 0, names: 0 };
for (const name of readdirSync(FAR)) {
  const m = /^([frh])(-?\d+_-?\d+)\.(?:bin|json)$/.exec(name), file = join(FAR, name);
  if (!m) continue;
  const [, type, id] = m;
  if (!blocks.has(id!)) { unlinkSync(file); count.files++; if (type === 'f') count.blocks++; continue; }
  if (type === 'f') {
    const was = new Uint8Array(readFileSync(file)), b = decodeMid(was), buildings = b.buildings.filter((g) => within(k, g.cx, g.cz, BEYOND.houses));
    count.boxes += b.buildings.length - buildings.length;
    if (buildings.length < b.buildings.length) writeFileSync(file, encodeMid({ ...b, buildings }));
  } else if (type === 'r') {
    const { note, roads: all } = read(file) as { note: string; roads: FarRoad[] }, kept = cutRoads(all, k);
    if (!kept.length) { unlinkSync(file); count.files++; continue; }
    roads.set(id!, kept);
    writeFileSync(file, JSON.stringify({ note, roads: kept }) + '\n');
  } else {
    const { houses, ...head } = read(file) as { houses: { o: number[] }[] }, kept = houses.filter((h) => within(k, h.o[0]! / 10, h.o[1]! / 10, BEYOND.houses));
    count.houses += houses.length - kept.length;
    if (!kept.length) { unlinkSync(file); count.files++; continue; }
    writeFileSync(file, JSON.stringify({ ...head, houses: kept }) + '\n');
  }
}
writeFileSync(join(FAR, 'decks.json'), decksFile(roads));
{
  const file = join(FAR, 'names.json'), { note, places, roads: named } = read(file) as { note: string; places: { x: number; z: number }[]; roads: { x: number; z: number }[] };
  const inside = (n: { x: number; z: number }) => within(k, n.x, n.z), p = places.filter(inside), r = named.filter(inside);
  count.names = places.length + named.length - p.length - r.length;
  writeFileSync(file, JSON.stringify({ note, places: p, roads: r }) + '\n');
}
{
  // the trails of the map (build-trails.ts): cut to the region, those with a part in the kommun
  const file = join(TOWN, 'trails.gen.json'), { note, sources, trails } = read(file) as TrailsFile;
  const kept = clipTrails(trails, loadRegion()).filter((t) => t.lines.some((l) => l.some((_, i) => i % 2 === 0 && within(k, l[i]!, l[i + 1]!))));
  writeFileSync(file, trailsJson({ note, sources, trails: kept }));
}
const file = join(TOWN, 'line.gen.json'), { nodes, edges, stops, portals, ...head } = read(file), net = cutRail(nodes, edges, portals, k);
writeFileSync(file, writeLines(head, { nodes: net.nodes, edges: net.edges, stops: stops.filter((s: { a: [number, number] }) => within(k, ...s.a)), portals: net.portals }));
console.log(`border: ${count.blocks} far blocks and ${count.files - count.blocks} of their road and house files gone, ${count.houses} houses, ${count.boxes} far boxes and ${count.names} names; the line ${edges.length} -> ${net.edges.length} tracks, cut at ${net.cut.join(', ') || 'nothing new'}`);
