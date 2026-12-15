// Lantmäteriet's Markhöjdmodell (the ground itself, without trees and houses, 1 m, SWEREF 99 TM and
// RH2000, CC BY 4.0) as this pipeline keeps it: cells of 1 km on their grid, at the two resolutions
// we need, in data/raw/lm/dem/<2|8>m/<north km>_<east km>.lmh. fetch-lm.ts writes them, dem.ts reads
// them. Pure but for what is passed in.
import { deflateSync, inflateSync } from 'node:zlib';
import type { Box, Region } from './region.ts';
import { farPieces, loadBorder } from './border.ts';

/** Which parts of the map take their ground from Lantmäteriet; every other keeps Copernicus, whatever
 *  lies in data/raw. The far layer is 'far', the railway between the towns 'line', a town its key in
 *  town/areas, the town itself 'almhult'. One is added here in the pull request that builds it anew,
 *  in the order of docs/design/lm-ground.md. */
export const LM_AREAS: readonly string[] = ['far', 'line', 'eneryda', 'virestad', 'haradsback', 'delary', 'hallaryd', 'goteryd', 'pjatteryd', 'liatorp', 'dio', 'almhult'];

/** Metres: a cell's side, and the sides of its pixels: `fine` for the tiles (a height every 5 m) and the
 *  railway, `coarse` for the far layer (every 50 m). Their files have both as overviews of the 1 m. */
export const CELL = 1000, FINE = 2, COARSE = 8;
export type Res = typeof FINE | typeof COARSE;
/** A file's side (m): they are called by it, 626_44 is the 10 km from N 6 260 000, E 440 000. */
export const SQUARE = 10_000;

/** A cell: its south-west corner in km. */
export type Cell = { n: number; e: number };
export const cellKey = (c: Cell) => `${c.n}_${c.e}`;
export const squareOf = (c: Cell) => `${Math.floor(c.n / 10)}_${Math.floor(c.e / 10)}`;

/** The cells a box of the world touches with `pad` metres round it. */
export function cellsOfBox(b: Box, origin: { e: number; n: number }, pad: number): Cell[] {
  const out: Cell[] = [], k = (v: number) => Math.floor(v / CELL);
  for (let n = k(origin.n - b.maxZ - pad); n <= k(origin.n - b.minZ + pad); n++)
    for (let e = k(origin.e + b.minX - pad); e <= k(origin.e + b.maxX + pad); e++) out.push({ n, e });
  return out;
}

/** What is needed: fine cells round the towns (as far out as dem.ts looks) and along the railway, coarse
 *  ones under every block of the far layer. Sorted, each once. */
export function cellsNeeded(region: Region, line: readonly (readonly [number, number, number])[][], origin: { e: number; n: number }): Record<Res, Cell[]> {
  const unique = (cs: Cell[]) => [...new Map(cs.map((c) => [cellKey(c), c])).values()].sort((a, b) => a.n - b.n || a.e - b.e);
  const at = (x: number, z: number) => cellsOfBox({ minX: x, maxX: x, minZ: z, maxZ: z }, origin, 150);
  const along = line.flatMap((pts) => pts.flatMap(([x, , z], i) => {
    if (!i) return at(x, z);
    const [px, , pz] = pts[i - 1]!, n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 100));
    return Array.from({ length: n }, (_, k) => at(px + ((x - px) * (k + 1)) / n, pz + ((z - pz) * (k + 1)) / n)).flat();
  }));
  return {
    [FINE]: unique([...region.towns.flatMap((t) => cellsOfBox(t, origin, 500)), ...along]),
    [COARSE]: unique(farPieces(region, loadBorder()).flatMap((p) => cellsOfBox(p, origin, 50))),
  };
}

// A cell's file: "LMH1", the pixel's side in metres (u16), pixels per side (u16), then deflated: each
// row from the north, west to east, centimetres over sea level as u16, each the step from the one before.
/** No height there. */
const NONE = 0xffff;

/** A cell's bytes, from its heights in metres (row by row from the north; anything impossible: none there). */
export function encodeCell(res: Res, heights: ArrayLike<number>): Uint8Array {
  const n = CELL / res;
  if (heights.length !== n * n) throw new Error(`a cell of ${res} m has ${n} × ${n} heights, not ${heights.length}`);
  const raw = Buffer.alloc(n * n * 2);
  for (let k = 0, last = 0; k < n * n; k++) {
    const h = heights[k]!, v = h > -0.005 && h < 655 ? Math.max(0, Math.round(h * 100)) : NONE;
    raw.writeUInt16LE((v - last) & 0xffff, k * 2);
    last = v;
  }
  const head = Buffer.alloc(8);
  head.write('LMH1', 'latin1'); head.writeUInt16LE(res, 4); head.writeUInt16LE(n, 6);
  return Buffer.concat([head, deflateSync(raw, { level: 9 })]);
}

/** Its heights in centimetres (0xffff: none). */
export function decodeCell(bytes: Uint8Array, res: Res): Uint16Array {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = CELL / res;
  if (b.toString('latin1', 0, 4) !== 'LMH1' || b.readUInt16LE(4) !== res || b.readUInt16LE(6) !== n) throw new Error(`not a cell of ${res} m`);
  const raw = inflateSync(b.subarray(8)), out = new Uint16Array(n * n);
  if (raw.length !== n * n * 2) throw new Error('a cell cut short');
  for (let k = 0, last = 0; k < out.length; k++) out[k] = last = (last + raw.readUInt16LE(k * 2)) & 0xffff;
  return out;
}

/** Heights by SWEREF 99 TM (E, N), bilinear between the middles of the pixels, also from one cell into the
 *  next; null where there is none. `read`: a cell's bytes, null when it isn't there. */
export function lmHeights(res: Res, read: (cell: string) => Uint8Array | null): (E: number, N: number) => number | null {
  const per = CELL / res, cells = new Map<string, Uint16Array | null>();
  const pixel = (i: number, j: number): number | null => { // i east, j north, counted from 0, 0
    const e = Math.floor(i / per), n = Math.floor(j / per), key = `${n}_${e}`;
    let c = cells.get(key);
    if (c === undefined) { const b = read(key); cells.set(key, c = b && decodeCell(b, res)); }
    const v = c ? c[(per - 1 - (j - n * per)) * per + i - e * per]! : NONE;
    return v === NONE ? null : v / 100;
  };
  return (E, N) => {
    const x = E / res - 0.5, y = N / res - 0.5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const a = pixel(i, j), b = pixel(i + 1, j), c = pixel(i, j + 1), d = pixel(i + 1, j + 1);
    if (a == null || b == null || c == null || d == null) return null;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
}

// Their list of files (a STAC collection, open to all): https://api.lantmateriet.se/stac-hojd/v1
export type StacItem = { id: string; properties: { datetime?: string; andringsdatum?: string }; assets: Record<string, { href: string; 'file:size'?: number; 'file:checksum'?: string; 'proj:bbox'?: number[] }> };
export type Square = { id: string; url: string; bytes: number; checksum: string; measured: string; e: number; n: number };

/** The files of the squares in `want`. Only the height grid itself (the asset `data`): the files beside it (break lines,
 *  origin) aren't asked for. Throws when one isn't in the list or isn't where its name says. */
export function squaresFrom(items: readonly StacItem[], want: readonly string[]): Square[] {
  return want.map((id) => {
    const it = items.find((i) => i.id === id), a = it?.assets.data;
    if (!it || !a) throw new Error(`lm: no square ${id} in Lantmäteriet's list`);
    const [n, e] = id.split('_').map((v) => Number(v) * SQUARE) as [number, number], b = a['proj:bbox'];
    if (!b || b[0] !== e || b[1] !== n || b[2] !== e + SQUARE || b[3] !== n + SQUARE) throw new Error(`lm: square ${id} lies at ${b}`);
    const u = new URL(a.href);
    // (the login is sent there, and nowhere else)
    if (u.protocol !== 'https:' || u.hostname !== 'dl1.lantmateriet.se') throw new Error(`lm: square ${id} is at ${u.origin}`);
    return { id, url: a.href, bytes: a['file:size'] ?? 0, checksum: a['file:checksum'] ?? '', measured: (it.properties.datetime ?? '').slice(0, 10), e, n };
  });
}

/** The pixels of a square's picture (`res` metres each, from its north-west corner) that a cell is: [x0, y0, x1, y1]. */
export function windowOf(c: Cell, sq: { e: number; n: number }, res: number): [number, number, number, number] {
  const per = CELL / res, x = (c.e * CELL - sq.e) / res, y = (sq.n + SQUARE - (c.n + 1) * CELL) / res;
  return [x, y, x + per, y + per];
}

/** LM_USER and LM_PASSWORD from the environment or the .env texts given, first found first; null without both. */
export function lmLogin(env: Record<string, string | undefined>, files: readonly string[]): { user: string; password: string } | null {
  const find = (name: string) => {
    if (env[name]) return env[name]!;
    for (const t of files) {
      const v = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=[ \\t]*(.*)$`, 'm').exec(t)?.[1]?.trim();
      const q = v && /^(["'])(.*)\1$/.exec(v);
      if (v) return q ? q[2]! : v;
    }
    return '';
  };
  const user = find('LM_USER'), password = find('LM_PASSWORD');
  return user && password ? { user, password } : null;
}
export const basicAuth = (l: { user: string; password: string }) => `Basic ${Buffer.from(`${l.user}:${l.password}`, 'utf8').toString('base64')}`;
