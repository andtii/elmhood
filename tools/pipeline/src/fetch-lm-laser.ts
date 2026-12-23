// Lantmäteriet's laser points (Laserdata Nedladdning, skog) into data/raw/laserdata-skog (git-ignored): the squares of
// 2.5 km that Älmhult's buildings stand in, some 130 MB each, the newest flight of each. For build-lm-roofs.ts.
//   pnpm run fetch lm-laser              what isn't there yet
//   pnpm run fetch lm-laser --dry-run    what that is (no login needed)
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { RAW, ROOT, TILES } from './paths.ts';
import { fromSweref, loadGrid } from './proj.ts';
import { basicAuth, type StacItem } from './lm.ts';
import { listItems, login } from './fetch-lm.ts';
import { almhultTileIds } from './town-tiles.ts';
import type { GenBuilding } from './buildings.ts';

const SIDE = 2500, HOST = 'dl1.lantmateriet.se';
/** Their name for the square a place lies in: its south-western corner, in hundreds of metres. */
const squareOf = (e: number, n: number) => `${Math.floor(n / SIDE) * SIDE / 100}_${Math.floor(e / SIDE) * SIDE / 100}`;

export async function fetchLmLaser(args: string[]) {
  const { e, n } = loadGrid().origin, dir = join(RAW, 'laserdata-skog');
  const squares = new Set(almhultTileIds(ROOT).flatMap((id) => (JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8')).buildings as GenBuilding[]).map((b) => squareOf(e + b.obb.cx, n - b.obb.cz))));
  const there = existsSync(dir) ? readdirSync(dir) : [], lacks = [...squares].sort().filter((q) => !there.some((f) => f.includes(`-${q}_`) && f.endsWith('.laz')));
  console.log(`lm-laser: ${squares.size} squares, ${lacks.length} to fetch${lacks.length ? `: ${lacks.join(', ')}` : ''}`);
  if (!lacks.length) return;
  const at = lacks.flatMap((q) => { const [y, x] = q.split('_').map((v) => Number(v) * 100) as [number, number]; return [[x, y], [x + SIDE, y], [x, y + SIDE], [x + SIDE, y + SIDE]].map(([a, b]) => fromSweref(a!, b!)); });
  const lon = at.map((q) => q[0]), lat = at.map((q) => q[1]);
  const items = await listItems([Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)], 'dsm-skoglig-copc');
  const newest = (q: string) => items.filter((i) => i.id.includes(`-${q}_`)).sort((a, b) => (a.properties.datetime! < b.properties.datetime! ? 1 : -1))[0];
  const file = (i: StacItem) => Object.values(i.assets).find((a) => a.href.endsWith('.laz'))!;
  const auth = args.includes('--dry-run') ? '' : basicAuth(login('Laserdata Nedladdning, skog'));
  mkdirSync(dir, { recursive: true });
  for (const q of lacks) {
    const i = newest(q);
    if (!i) { console.log(`  ${q}: not in their list`); continue; }
    const { href, 'file:size': size } = file(i), url = new URL(href), out = join(dir, url.pathname.split('/').pop()!);
    console.log(`  ${i.id}: ${((size ?? 0) / 1e6).toFixed(0)} MB, flown ${i.properties.datetime?.slice(0, 10)}`);
    if (!auth) continue;
    if (url.protocol !== 'https:' || url.hostname !== HOST) throw new Error(`lm-laser: ${q} is at ${url.hostname}`); // (the login goes nowhere else)
    const res = await fetch(url, { headers: { Authorization: auth } });
    if (!res.ok || !res.body) throw new Error(`lm-laser: ${q} answers ${res.status}`);
    await pipeline(Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]), createWriteStream(`${out}.part`));
    renameSync(`${out}.part`, out);
  }
}
