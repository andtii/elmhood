// Lantmäteriet's height model into data/raw/lm/dem (git-ignored), cell by cell (lm.ts): only the parts we
// need of their files, which are made for that (GeoTIFFs in tiles, with coarser pictures of themselves).
//   pnpm run fetch lm              what isn't there yet (a run that stops goes on where it was)
//   pnpm run fetch lm --dry-run    what that is, from their open list: no login needed
//   pnpm run fetch lm --fresh      all of it again
// The login is LM_USER and LM_PASSWORD, in the environment or server/.env (this checkout's or the main
// one's): never printed. Nothing reads what is fetched until its area is in LM_AREAS.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fromUrl, type GeoTIFF, type GeoTIFFImage } from 'geotiff';
import { RAW, ROOT, TOWN } from './paths.ts';
import { loadGrid } from './proj.ts';
import { loadRegion } from './area.ts';
import { COARSE, FINE, SQUARE, basicAuth, cellKey, cellsNeeded, encodeCell, lmLogin, squareOf, squaresFrom, windowOf, type Cell, type Res, type Square, type StacItem } from './lm.ts';

const LISTS = 'https://api.lantmateriet.se/stac-hojd/v1/collections';
const UA = 'elmhood-pipeline/0.1';
export const LM_DIR = join(RAW, 'lm/dem');
export const cellFile = (dir: string, res: Res, key: string) => join(dir, `${res}m`, `${key}.lmh`);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The files in one of their lists that touch a box of longitudes and latitudes. */
export async function listItems(bbox: number[], list = 'dtm-cog'): Promise<StacItem[]> {
  const out: StacItem[] = [];
  let url: string | undefined = `${LISTS}/${list}/items?limit=100&bbox=${bbox.map((v) => v.toFixed(4)).join(',')}`;
  for (let page = 0; url && page < 20; page++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`lm: their list answers ${res.status}`);
    const j = (await res.json()) as { features: StacItem[]; links?: { rel: string; href: string }[] };
    out.push(...j.features);
    url = j.links?.find((l) => l.rel === 'next')?.href;
  }
  return out;
}

const envTexts = () => {
  let main = '';
  try { main = dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()); } catch { /* not a checkout */ }
  return [ROOT, main].filter(Boolean).map((d) => join(d, 'server/.env')).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8'));
};

/** The login, or an error that says what is needed. */
export function login(product: string) {
  const l = lmLogin(process.env, envTexts());
  if (!l) throw new Error(`lm: no login: LM_USER=... and LM_PASSWORD=... in server/.env (an account at geotorget.lantmateriet.se that has ordered ${product}, which is free)`);
  return l;
}

/** Their picture of a square at `res` metres a pixel. */
export async function pictureAt(tiff: GeoTIFF, res: Res): Promise<GeoTIFFImage> {
  const sizes: number[] = [];
  for (let k = 0, n = await tiff.getImageCount(); k < n; k++) {
    const img = await tiff.getImage(k), mask = ((await img.fileDirectory.loadValue('NewSubfileType').catch(() => 0)) ?? 0) as number;
    if (mask & 4) continue;
    if (img.getWidth() === SQUARE / res && img.getHeight() === SQUARE / res) return img;
    sizes.push(img.getWidth());
  }
  throw new Error(`lm: no picture of ${SQUARE / res} pixels a side in it, only ${sizes.join(', ')}`);
}

/** One cell's heights out of a square. */
export async function readCell(img: GeoTIFFImage, c: Cell, sq: { e: number; n: number }, res: Res): Promise<Float32Array> {
  const nodata = img.getGDALNoData();
  const [band] = (await img.readRasters({ window: windowOf(c, sq, res), samples: [0] })) as unknown as ArrayLike<number>[];
  return Float32Array.from(band!, (v) => (v === nodata ? NaN : v));
}

async function tried<T>(what: string, f: () => Promise<T>): Promise<T> {
  for (let k = 0; ; k++) try { return await f(); } catch (e) {
    if (k >= 3) throw new Error(`lm: ${what}: ${(e as Error).message}`);
    console.warn(`  ${what}: ${(e as Error).message}; again in ${5 * (k + 1)} s`);
    await sleep(5000 * (k + 1));
  }
}

/** Reads `cells` of one square and writes them. Returns how many have pixels without a height. */
export async function fetchSquare(sq: Square, url: string, auth: string, cells: Record<Res, Cell[]>, dir: string): Promise<number> {
  // asked once by itself first, so that a wrong login or a server that won't give parts says so plainly
  const res = await fetch(url, { headers: { 'User-Agent': UA, Authorization: auth, Range: 'bytes=0-15' } });
  await res.body?.cancel();
  if (res.status === 401 || res.status === 403) throw new Error(`lm: the login isn't good for ${sq.id} (${res.status}): LM_USER and LM_PASSWORD, and has the account ordered Markhöjdmodell Nedladdning?`);
  if (res.status !== 206) throw new Error(`lm: ${sq.id} answers ${res.status} when asked for a part of it (206 expected)`);
  const tiff = await tried(sq.id, () => fromUrl(url, { headers: { 'User-Agent': UA, Authorization: auth }, allowFullFile: false, blockSize: 262144, cacheSize: 60 }));
  let holes = 0;
  for (const r of [COARSE, FINE] as const) {
    if (!cells[r].length) continue;
    const img = await tried(sq.id, () => pictureAt(tiff, r));
    for (const c of cells[r]) {
      const h = await tried(`${sq.id}, cell ${cellKey(c)}`, () => readCell(img, c, sq, r));
      if (h.some((v) => !(v > -0.005 && v < 655))) holes++;
      const f = cellFile(dir, r, cellKey(c));
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(`${f}.part`, encodeCell(r, h)); renameSync(`${f}.part`, f); // (never half a cell)
    }
  }
  return holes;
}

export async function fetchLm(args: string[]) {
  const dry = args.includes('--dry-run'), fresh = args.includes('--fresh');
  const region = loadRegion(), grid = loadGrid();
  const line = (JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8')).edges as { pts: [number, number, number][] }[]).map((e) => e.pts);
  const all = cellsNeeded(region, line, grid.origin);
  const lacks = (r: Res) => all[r].filter((c) => fresh || !existsSync(cellFile(LM_DIR, r, cellKey(c))));
  const todo: Record<Res, Cell[]> = { [FINE]: lacks(FINE), [COARSE]: lacks(COARSE) };
  const ids = [...new Set([...all[FINE], ...all[COARSE]].map(squareOf))].sort();
  const { fromSweref } = await import('./proj.ts');
  const corners = ids.flatMap((id) => { const [n, e] = id.split('_').map((v) => Number(v) * SQUARE) as [number, number]; return [[e, n], [e + SQUARE, n], [e, n + SQUARE], [e + SQUARE, n + SQUARE]].map(([x, y]) => fromSweref(x!, y!)); });
  const lon = corners.map((c) => c[0]), lat = corners.map((c) => c[1]);
  const squares = squaresFrom(await listItems([Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)]), ids);
  // what each square was when its cells were read: theirs change (a new flight), ours don't until --fresh
  const logFile = join(LM_DIR, 'squares.json');
  const log: Record<string, { checksum: string; measured: string }> = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : {};
  const newer = squares.filter((s) => log[s.id] && log[s.id]!.checksum !== s.checksum).map((s) => s.id);
  if (newer.length && !fresh) console.log(`lm: measured anew since it was fetched (--fresh takes all again): ${newer.join(', ')}`);
  console.log(`lm: ${ids.length} squares of 10 km; ${todo[FINE].length} of ${all[FINE].length} km² to read at ${FINE} m, ${todo[COARSE].length} of ${all[COARSE].length} at ${COARSE} m`);
  if (dry) {
    for (const s of squares) console.log(`  ${s.id}  ${(s.bytes / 1e6).toFixed(0)} MB whole, measured ${s.measured}: ${todo[FINE].filter((c) => squareOf(c) === s.id).length} cells at ${FINE} m, ${todo[COARSE].filter((c) => squareOf(c) === s.id).length} at ${COARSE} m`);
    return;
  }
  if (!todo[FINE].length && !todo[COARSE].length) return;
  const auth = basicAuth(login('Markhöjdmodell Nedladdning'));
  mkdirSync(LM_DIR, { recursive: true });
  for (const [k, s] of squares.entries()) {
    const mine = { [FINE]: todo[FINE].filter((c) => squareOf(c) === s.id), [COARSE]: todo[COARSE].filter((c) => squareOf(c) === s.id) } as Record<Res, Cell[]>;
    if (!mine[FINE].length && !mine[COARSE].length) continue;
    const holes = await fetchSquare(s, s.url, auth, mine, LM_DIR);
    if (!log[s.id] || fresh) log[s.id] = { checksum: s.checksum, measured: s.measured };
    writeFileSync(logFile, `${JSON.stringify(log, null, 1)}\n`);
    console.log(`  ${k + 1}/${squares.length} ${s.id}: ${mine[FINE].length} cells at ${FINE} m, ${mine[COARSE].length} at ${COARSE} m${holes ? `, ${holes} with pixels without a height` : ''}`);
  }
}
