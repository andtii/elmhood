// town/trails.gen.json: the kommun's trails for the town map, from data/raw/trails/ (fetch-trails.ts).
// Deterministic: the same raw files give the same bytes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { clipTrails, fromNv, fromOsm, mergeTrails, parseNv, simplify, trailsJson, type Trail, type TrailsFile } from './trails.ts';
import { loadRegion } from './area.ts';
import { loadBorder, within } from './border.ts';
import { SKANERUNDAN, buildLit, pathGraph, type LitFile, type LitTrack } from './lit.ts';

const KOMMUN = 'Älmhult';
const f = frame(loadGrid());
const dir = join(RAW, 'trails');
const border = loadBorder(), inKommunSomewhere = (lines: number[][]) => lines.some((l) => l.some((_, i) => i % 2 === 0 && within(border, l[i]!, l[i + 1]!)));
const raw = JSON.parse(readFileSync(join(dir, 'osm.json'), 'utf8'));
const osm = fromOsm(raw, f.lonLatToWorld);
// the lit tracks: their own file for the game (elljus/), and on the map with the others
const paths = pathGraph(raw, f.lonLatToWorld), lit = buildLit(paths);
const onMap = (t: LitTrack, id: string, name: string, kind: Trail['kind'], colour: string) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < t.pts.length; i += 2) pts.push([t.pts[i], t.pts[i + 1]]);
  const line = simplify(pts, 2).flatMap(([x, z]) => [Math.round(x), Math.round(z)]);
  osm.push({ id, name, kind, colour, len: t.len, src: 'osm', lines: [line] } satisfies Trail);
};
for (const t of lit) onMap(t, `lit-${t.id}`, `${t.name} (elljusspår)`, 'spår', '#e0a800');
// and Skånerundan, the same way: a trail on the map, no lamps and no skis (its id puts it before the lit track, which is drawn over it where they are one)
for (const t of buildLit(paths, [SKANERUNDAN])) onMap(t, `klöxhult-${t.id}`, t.name, 'led', '#b0368a');
const nv = fromNv(parseNv(readFileSync(join(dir, 'nv.gml'), 'utf8'), f.sweToWorld), KOMMUN);
// cut to the region (the map shows that and no more), and only those that are in the kommun somewhere
const merged = mergeTrails(osm, nv);
const trails = clipTrails(merged, loadRegion()).filter((t) => inKommunSomewhere(t.lines));
const litOut: LitFile = {
  note: 'The lit tracks (elljusspår): skiing from November to March, jogging the rest of the year (apps/client/src/elljus/). Made by tools/pipeline/src/build-trails.ts from lit.ts; never edit by hand.',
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
const json = trailsJson(out);
const file = join(TOWN, 'trails.gen.json');
writeFileSync(file, json);
console.log(`trails: ${osm.length} from OpenStreetMap, ${nv.length} from Naturvårdsverket (${nv.length - (merged.length - osm.length)} the same as one in OSM), ${merged.length - trails.length} outside the region -> ${trails.length} in ${file} (${(json.length / 1024).toFixed(0)} kB)`);
for (const t of trails) console.log(`  ${t.id.padEnd(16)} ${t.kind.padEnd(4)} ${String(t.len).padStart(6)} m  ${t.name}`);
