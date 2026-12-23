// town/mown.gen.json: which of the map's grass is mown (mown.ts), from OpenStreetMap's extract and the tiles that are there.
//   node src/build-mown.ts              all of it (needs the extract: pnpm run fetch extract)
//   node src/build-mown.ts --fairways   only the disc golf courses' fairways, from the tiles' games.json; the map's part stays
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegion } from './area.ts';
import { loadBorder, within } from './border.ts';
import { fairwaysOf, mownKind, mownList, stripsOf, stripWide, type MownFile } from './mown.ts';
import { loadOsm } from './osm.ts';
import { degrees, loadExtract } from './osm-extract.ts';
import { RAW, TILES, TOWN } from './paths.ts';
import { frame, loadGrid } from './proj.ts';
import { tileId, tileOfWorld } from '../../../packages/protocol/src/grid.ts';

const file = join(TOWN, 'mown.gen.json'), json = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const tiles = readdirSync(TILES).filter((id) => existsSync(join(TILES, id, 'tile.gen.json'))).sort();
let map: Pick<MownFile, 'ids' | 'beyond' | 'strips'> = existsSync(file) ? json<MownFile>(file) : { ids: {}, beyond: [], strips: [] };
if (!process.argv.includes('--fairways')) {
  const raw = join(RAW, 'mown.json');
  mkdirSync(RAW, { recursive: true });
  writeFileSync(raw, loadExtract().pick(degrees(loadRegion()), (type, t) => type !== 'node' && (!!mownKind(t) || stripWide(t) > 0)));
  const there = new Set(tiles), border = loadBorder(), tiled = new Set(tiles.flatMap((id) => json<{ areas: { id: string; kind: string }[] }>(join(TILES, id, 'tile.gen.json')).areas.flatMap((a) => (a.kind === 'grass' ? a.id.replace(/[.:].*$/, '') : []))));
  const osm = loadOsm(frame(loadGrid()).lonLatToWorld, raw), inside = (x: number, z: number) => within(border, x, z);
  map = { ...mownList(osm.areas, tiled, (x, z) => { const t = tileOfWorld(x, z); return there.has(tileId(t.tx, t.ty)); }, inside), strips: stripsOf(osm.ways, inside) };
}
const fairways = tiles.flatMap((id) => { const f = join(TILES, id, 'games.json'); return existsSync(f) ? json<{ boards: { holes?: Parameters<typeof fairwaysOf>[0] }[] }>(f).boards.flatMap((b) => fairwaysOf(b.holes ?? [])) : []; });
const out: MownFile = { note: 'Which of the map\'s grass is mown (tools/pipeline/src/build-mown.ts); the rest far from houses is field. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'], ids: map.ids, beyond: map.beyond, strips: map.strips, fairways };
const lines = (l: string[]) => (l.length ? `\n${l.join(',\n')}\n` : '');
writeFileSync(file, `{"note":${JSON.stringify(out.note)},"sources":${JSON.stringify(out.sources)},"ids":{${lines(Object.entries(out.ids).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`))}},"beyond":[${lines(out.beyond.map((b) => JSON.stringify(b)))}],"strips":[${lines(out.strips.map((b) => JSON.stringify(b)))}],"fairways":${JSON.stringify(fairways)}}\n`);
console.log(`mown: ${Object.keys(out.ids).length} of the tiles' areas, ${out.beyond.length} beyond them, ${fairways.length / 3} circles of fairway, ${out.strips.length} grass strips of an airfield -> ${file} (${(readFileSync(file).length / 1024).toFixed(1)} kB)`);
