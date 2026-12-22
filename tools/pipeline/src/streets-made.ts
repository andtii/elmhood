// What an area's streets.gen.json files were made from and what was written, as fingerprints in one small file
// (town/streets.gen.json, a region town's in town/areas/<key>/). The raw OpenStreetMap data isn't committed, so CI can't
// make the files again; it can see that something they are made from, or one of them, has changed since
// (streets-made.test.ts). The tiles carry the raw data's date, so new raw data shows too once the tiles are built.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { areaTileIds, type Area } from './area.ts';
import type { Region } from './region.ts';
import { GRID_FILE, ROOT, TILES, TOWN } from './paths.ts';

const text = (f: string) => readFileSync(f, 'utf8').replaceAll('\r\n', '\n');
const hash = (parts: string[]) => { const h = createHash('sha256'); for (const p of parts) h.update(p).update('\0'); return h.digest('hex').slice(0, 16); };

/** A file and every file of the repository it imports by a relative path, with theirs. */
export function codeOf(file: string, seen = new Set<string>()): string[] {
  if (!seen.has(file)) {
    seen.add(file);
    for (const m of text(file).matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;]*?\bfrom\s+)?'(\.[^']+\.ts)'/gm)) codeOf(join(dirname(file), m[1]), seen);
  }
  return [...seen].sort();
}
/** The packages are imported by name and are mostly about other things: these two have the streets' and the bridge's numbers. */
const SHARED = ['street.ts', 'bridge.ts'].map((f) => join(ROOT, 'packages/protocol/src', f));
const CODE = join(ROOT, 'tools/pipeline/src/build-streets.ts');

export const madeFile = (area: Area) => join(area.key ? join(TOWN, 'areas', area.key) : TOWN, 'streets.gen.json');

export type Made = { code: string; tiles: string; town: string; written: string };
export function made(area: Area, region: Region): Made {
  const ids = areaTileIds(area, region, readdirSync(TILES));
  const of = (name: string) => ids.map((id) => join(TILES, id, name)).filter((f) => existsSync(f)).flatMap((f) => [relative(TILES, f), text(f)]);
  // of Älmhult's places only what they are and where their doors are; a town's shop fronts are made from all of it
  const places = area.key ? text(area.placesFile)
    : JSON.stringify((JSON.parse(text(area.placesFile)).places as { kind: string; door?: unknown }[]).map((p) => [p.kind, p.door]));
  const others = [join(dirname(area.placesFile), 'houses.gen.json'), ...(area.key ? [] : [join(TOWN, 'buses.json')])];
  return {
    code: hash([...codeOf(CODE), ...SHARED].flatMap((f) => [relative(ROOT, f).replaceAll('\\', '/'), text(f)])),
    tiles: hash(of('tile.gen.json')),
    town: hash([places, text(GRID_FILE), text(join(TOWN, 'region.json')), ...others.map((f) => (existsSync(f) ? text(f) : ''))]),
    written: hash(of('streets.gen.json')),
  };
}
