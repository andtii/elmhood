// town/trails.gen.json: the kommun's trails for the town map, from data/raw/trails/ (fetch-trails.ts).
// Deterministic: the same raw files give the same bytes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { clipTrails, fromNv, fromOsm, mergeTrails, parseNv, simplify, type Trail, type TrailsFile } from './trails.ts';
import { loadRegion } from './area.ts';
import { buildLit, pathGraph, type LitFile } from './lit.ts';

const KOMMUN = 'Älmhult';
const f = frame(loadGrid());
const dir = join(RAW, 'trails');
const raw = JSON.parse(readFileSync(join(dir, 'osm.json'), 'utf8'));
const osm = fromOsm(raw, f.lonLatToWorld);
// the lit tracks: their own file for the game (elljus/), and on the map with the others
const lit = buildLit(pathGraph(raw, f.lonLatToWorld));
for (const t of lit) {
  const pts: [number, number][] = [];
  for (let i = 0; i < t.pts.length; i += 2) pts.push([t.pts[i], t.pts[i + 1]]);
  const line = simplify(pts, 2).flatMap(([x, z]) => [Math.round(x), Math.round(z)]);
  osm.push({ id: `lit-${t.id}`, name: `${t.name} (elljusspår)`, kind: 'spår', colour: '#e0a800', len: t.len, src: 'osm', lines: [line] } satisfies Trail);
}
const nv = fromNv(parseNv(readFileSync(join(dir, 'nv.gml'), 'utf8'), f.sweToWorld), KOMMUN);
// cut to the region: the map shows that and no more
const merged = mergeTrails(osm, nv);
const trails = clipTrails(merged, loadRegion());
const litOut: LitFile = {
  note: 'The lit tracks (elljusspår): jogging in summer, skiing at +2 °C and colder with snow on the ground (apps/client/src/elljus/). Made by tools/pipeline/src/build-trails.ts from lit.ts; never edit by hand.',
  sources: ['© OpenStreetMap contributors (ODbL)'],
  tracks: lit,
};
writeFileSync(join(TOWN, 'elljus.gen.json'), `{"note":${JSON.stringify(litOut.note)},"sources":${JSON.stringify(litOut.sources)},"tracks":[\n${lit.map((t) => JSON.stringify(t)).join(',\n')}\n]}\n`);
for (const t of lit) console.log(`lit track: ${t.name} ${t.len} m, ${t.pts.length / 2} points -> town/elljus.gen.json`);

const out: TrailsFile = {
  note: 'Älmhults kommun\'s hiking trails and running tracks for the town map (tools/pipeline/src/build-trails.ts). Never edit by hand: pnpm fetch-trails, pnpm build-trails.',
  sources: ['© OpenStreetMap contributors (ODbL)', 'Naturvårdsverket, Leder och friluftsanordningar (CC0)'],
  trails,
};
// one trail per line: small diffs when a trail changes
const json = `{"note":${JSON.stringify(out.note)},"sources":${JSON.stringify(out.sources)},"trails":[\n${trails.map((t) => JSON.stringify(t)).join(',\n')}\n]}\n`;
const file = join(TOWN, 'trails.gen.json');
writeFileSync(file, json);
console.log(`trails: ${osm.length} from OpenStreetMap, ${nv.length} from Naturvårdsverket (${nv.length - (merged.length - osm.length)} the same as one in OSM), ${merged.length - trails.length} outside the region -> ${trails.length} in ${file} (${(json.length / 1024).toFixed(0)} kB)`);
for (const t of trails) console.log(`  ${t.id.padEnd(16)} ${t.kind.padEnd(4)} ${String(t.len).padStart(6)} m  ${t.name}`);
