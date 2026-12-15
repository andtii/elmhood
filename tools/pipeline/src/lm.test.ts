// Lantmäteriet's ground: which cells we need, the cells' files, heights across them, reading them out of
// a file on a server that wants a login, and that no area has it before its turn.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { writeArrayBuffer } from 'geotiff';
import { COARSE, FINE, LM_AREAS, basicAuth, cellKey, cellsNeeded, cellsOfBox, decodeCell, encodeCell, lmHeights, lmLogin, squareOf, squaresFrom, windowOf, type Cell, type Res, type StacItem } from './lm.ts';
import { cellFile, fetchSquare } from './fetch-lm.ts';
import { lmDem } from './dem.ts';
import { loadGrid } from './proj.ts';
import { loadRegion } from './area.ts';
import { farPieces, loadBorder } from './border.ts';
import { TOWN } from './paths.ts';

const O = loadGrid().origin;
/** Made-up ground, a plane: bilinear gives it back exactly (to the cells' centimetre). */
const truth = (E: number, N: number) => 140 + (E - O.e) * 0.003 - (N - O.n) * 0.002;
const cellOf = (c: Cell, res: Res, h = truth) => {
  const n = 1000 / res;
  return encodeCell(res, Array.from({ length: n * n }, (_, k) => h(c.e * 1000 + ((k % n) + 0.5) * res, (c.n + 1) * 1000 - (Math.floor(k / n) + 0.5) * res)));
};

test('the areas that have it are ones there are, and Älmhult is the last of the towns', () => {
  const keys = ['far', 'line', 'almhult', 'dio', 'liatorp', 'eneryda', 'virestad', 'haradsback', 'delary', 'hallaryd', 'goteryd', 'pjatteryd'];
  for (const a of LM_AREAS) assert.ok(keys.includes(a), a);
  if (LM_AREAS.includes('almhult')) assert.equal(LM_AREAS.length, keys.length);
});

test('the fine cells hold every town and the railway, the coarse ones the whole far layer', () => {
  const region = loadRegion(), line = (JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8')).edges as { pts: [number, number, number][] }[]).map((e) => e.pts);
  const need = cellsNeeded(region, line, O), has = { [FINE]: new Set(need[FINE].map(cellKey)), [COARSE]: new Set(need[COARSE].map(cellKey)) };
  const inside = (res: Res, x: number, z: number) => has[res].has(cellKey({ n: Math.floor((O.n - z) / 1000), e: Math.floor((O.e + x) / 1000) }));
  for (const t of region.towns) for (const x of [t.minX - 500, t.x, t.maxX + 500]) for (const z of [t.minZ - 500, t.z, t.maxZ + 500]) assert.ok(inside(FINE, x, z), `${t.name} ${x}, ${z}`);
  for (const pts of line) for (const [x, , z] of pts) for (const d of [-100, 100]) assert.ok(inside(FINE, x + d, z) && inside(FINE, x, z + d), `the line at ${x}, ${z}`);
  for (const p of farPieces(region, loadBorder())) for (const x of [p.minX - 20, p.maxX + 20]) for (const z of [p.minZ - 20, p.maxZ + 20]) assert.ok(inside(COARSE, x, z), `far ${p.id}`);
  assert.equal(has[FINE].size, need[FINE].length);
  assert.ok(need[FINE].length < 300, `${need[FINE].length} km² at ${FINE} m`);
});

test('a cell is in the square whose name it has, at its place in the picture', () => {
  assert.equal(squareOf({ n: 6267, e: 446 }), '626_44');   // Älmhult's station
  assert.deepEqual(windowOf({ n: 6267, e: 446 }, { n: 6260000, e: 440000 }, 8), [750, 250, 875, 375]);
  assert.deepEqual(windowOf({ n: 6260, e: 440 }, { n: 6260000, e: 440000 }, 2), [0, 4500, 500, 5000]);
  assert.deepEqual(windowOf({ n: 6269, e: 449 }, { n: 6260000, e: 440000 }, 1), [9000, 0, 10000, 1000]);
  assert.deepEqual(cellsOfBox({ minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, { e: 1000, n: 1050 }, 0), [{ n: 0, e: 1 }, { n: 1, e: 1 }]);
});

test('a cell read back is what was written, to the centimetre, with its holes', () => {
  const h = Array.from({ length: 125 * 125 }, (_, k) => 100 + Math.sin(k) * 60 + k / 1000);
  h[0] = NaN; h[77] = -9999; h[78] = -3.4e38; h[15624] = 700; h[200] = 0;
  const b = encodeCell(COARSE, h), c = decodeCell(b, COARSE);
  h.forEach((v, k) => assert.equal(c[k], [0, 77, 78, 15624].includes(k) ? 0xffff : Math.round(v * 100)));
  assert.deepEqual(encodeCell(COARSE, h), b);
  assert.throws(() => decodeCell(b, FINE), /not a cell of 2 m/);
  assert.throws(() => encodeCell(FINE, h), /500 × 500/);
});

test('heights go on from one cell into the next, also where four meet; none beside them', () => {
  const cells = new Map([[6266, 446], [6267, 446], [6266, 447], [6267, 447]].map(([n, e]) => [`${n}_${e}`, cellOf({ n: n!, e: e! }, COARSE)]));
  const at = lmHeights(COARSE, (k) => cells.get(k) ?? null);
  for (let d = -20; d <= 20; d += 0.7) for (const [E, N] of [[447000 + d, 6266500], [446500, 6267000 + d], [447000 + d, 6267000 - d], [446123 + d, 6267777]] as const)
    assert.ok(Math.abs(at(E, N)! - truth(E, N)) < 0.011, `${E}, ${N}: ${at(E, N)} (${truth(E, N)})`);
  assert.equal(at(445999, 6266500), null);
  assert.equal(at(446001, 6266500), null);   // within half a pixel of the edge: the next cell is missing
});

test('a stitch of fine cells in the coarse, and no height slipped in where there is none', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lmh-'));
  try {
    const put = (res: Res, c: Cell, h?: (E: number, N: number) => number) => { const f = cellFile(dir, res, cellKey(c)); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, cellOf(c, res, h)); };
    for (const e of [446, 447, 448]) for (const n of [6266, 6267, 6268]) put(COARSE, { n, e });
    put(FINE, { n: 6267, e: 447 }, (E, N) => truth(E, N) + 1);
    const dem = lmDem(loadGrid(), dir);
    assert.equal(dem.source, 'lantmateriet');
    const fine = [561, -300] as const, coarse = [-300, -300] as const;   // E 447500, N 6268033 and E 446639
    assert.ok(Math.abs(dem.height(fine[0], 200) - truth(O.e + fine[0], O.n - 200) - 1) < 0.011);
    assert.ok(Math.abs(dem.height(...coarse) - truth(O.e + coarse[0], O.n - coarse[1])) < 0.011);
    assert.throws(() => dem.height(5000, 0), /no height from Lantmäteriet at 5000, 0/);
  } finally { rmSync(dir, { recursive: true }); }
});

test('the login is taken from the environment first, then the files, quoted or not', () => {
  assert.deepEqual(lmLogin({}, ['A=1\nLM_USER="me@x.se"\nLM_PASSWORD=p=a#b c \n']), { user: 'me@x.se', password: 'p=a#b c' });
  assert.deepEqual(lmLogin({ LM_USER: 'u' }, ['', "LM_USER=other\nLM_PASSWORD='q'"]), { user: 'u', password: 'q' });
  assert.equal(lmLogin({}, ['LM_USER=\nLM_PASSWORD=x']), null);
  assert.equal(basicAuth({ user: 'å', password: 'b' }), `Basic ${Buffer.from('å:b').toString('base64')}`);
});

test('a square is one of theirs, where its name says, on their server: the login goes nowhere else', () => {
  const item = (id: string, href: string, bbox: number[]): StacItem => ({ id, properties: { datetime: '2025-09-20T00:00:00Z' }, assets: { data: { href, 'proj:bbox': bbox, 'file:size': 5, 'file:checksum': 'c' }, breakgeometry: { href: 'https://dl1.lantmateriet.se/b.gpkg' } } });
  const ok = item('626_44', 'https://dl1.lantmateriet.se/m626_44.tif', [440000, 6260000, 450000, 6270000]);
  assert.deepEqual(squaresFrom([ok], ['626_44']), [{ id: '626_44', url: 'https://dl1.lantmateriet.se/m626_44.tif', bytes: 5, checksum: 'c', measured: '2025-09-20', e: 440000, n: 6260000 }]);
  assert.throws(() => squaresFrom([ok], ['626_45']), /no square 626_45/);
  assert.throws(() => squaresFrom([{ ...ok, id: '626_45' }], ['626_45']), /lies at/);
  for (const bad of ['https://example.com/m.tif', 'http://dl1.lantmateriet.se/m.tif', 'https://dl1.lantmateriet.se.example.com/m.tif'])
    assert.throws(() => squaresFrom([item('626_44', bad, [440000, 6260000, 450000, 6270000])], ['626_44']), /is at/);
});

// A server like theirs: a login, and parts of a file. Its file is the 8 m picture of a square alone.
const LOGIN = { user: 'me', password: 'secret' }, SQ = { id: '626_44', url: '', bytes: 0, checksum: '', measured: '', e: 440000, n: 6260000 };
let server: Server, url = '', parts = true, asked = 0;
before(async () => {
  const n = 1250, data = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = truth(SQ.e + (i + 0.5) * 8, SQ.n + 10000 - (j + 0.5) * 8);
  data[0] = -9999;
  const file = Buffer.from(await writeArrayBuffer(data, { width: n, height: n, GDAL_NODATA: '-9999', ModelPixelScale: [8, 8, 0], ModelTiepoint: [0, 0, 0, SQ.e, SQ.n + 10000, 0] } as never) as ArrayBuffer);
  server = createServer((req, res) => {
    asked++;
    if (req.headers.authorization !== basicAuth(LOGIN)) { res.writeHead(401).end('no'); return; }
    const m = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range ?? '');
    if (!m || !parts) { res.writeHead(200).end(file); return; }
    const a = Number(m[1]), b = Math.min(file.length - 1, Number(m[2]));
    res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${file.length}`, 'Content-Length': b - a + 1 }).end(file.subarray(a, b + 1));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/m626_44.tif`;
});
after(() => server.close());

test('cells are read out of a file part by part, with the login', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lmh-'));
  try {
    const cells = [{ n: 6267, e: 446 }, { n: 6269, e: 440 }];
    assert.equal(await fetchSquare(SQ, url, basicAuth(LOGIN), { [FINE]: [], [COARSE]: cells }, dir), 1);   // (the second has a pixel without a height)
    const got = decodeCell(readFileSync(cellFile(dir, COARSE, '6267_446')), COARSE), want = decodeCell(cellOf(cells[0]!, COARSE), COARSE);
    got.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) <= 1, `pixel ${k}: ${v} (${want[k]})`));
    assert.equal(decodeCell(readFileSync(cellFile(dir, COARSE, '6269_440')), COARSE)[0], 0xffff);
  } finally { rmSync(dir, { recursive: true }); }
});

test('a wrong login, or a server that only sends whole files, stops at once and says why', async () => {
  const cells = { [FINE]: [], [COARSE]: [{ n: 6267, e: 446 }] };
  asked = 0;
  await assert.rejects(fetchSquare(SQ, url, basicAuth({ user: 'me', password: 'wrong' }), cells, '/nowhere'), (e: Error) => /login isn't good/.test(e.message) && !/wrong/.test(e.message));
  assert.equal(asked, 1);   // (asked again and again, an account is locked)
  parts = false;
  await assert.rejects(fetchSquare(SQ, url, basicAuth(LOGIN), cells, '/nowhere'), /206 expected/);
  parts = true;
});
