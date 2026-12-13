// The committed line through the region (town/line.gen.json, line.ts, rail.ts), its whole length:
// no step, no climb a railway couldn't make, the rails on the ground the far layer draws, and where
// a town has tracks of its own, the same heights as those.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { regionPieces, type Box, type Region } from './region.ts';
import { areaKey } from './town-tiles.ts';
import { EXTENT_PAD } from './rail.ts';
import { FAR, FAR_N } from './build-far.ts';
import { decodeMid } from '../../../apps/client/src/world/mid/format.ts';

const ROOT = join(import.meta.dirname, '../../..');
type P3 = [number, number, number];
type Edge = { id: string; kind: string; pts: P3[] };
const line = JSON.parse(readFileSync(join(ROOT, 'town/line.gen.json'), 'utf8')) as { edges: Edge[] };
const region = JSON.parse(readFileSync(join(ROOT, 'town/region.json'), 'utf8')) as Region;

/** The towns whose tracks are built on their own: there the line takes a town's heights (rail.ts). */
const built = region.towns.filter((t) => t.name === 'Älmhult' || existsSync(join(ROOT, 'town/areas', areaKey(t.name), 'rail.gen.json')));
const townFile = (name: string) => join(ROOT, name === 'Älmhult' ? 'town/rail.gen.json' : `town/areas/${areaKey(name)}/rail.gen.json`);
/** How far (x, z) lies outside every built town's tracks (0 inside one). */
const away = (x: number, z: number) => Math.min(...built.map((t) => Math.hypot(Math.max(0, t.minX - EXTENT_PAD - x, x - t.maxX - EXTENT_PAD), Math.max(0, t.minZ - EXTENT_PAD - z, z - t.maxZ - EXTENT_PAD))));
/** Between the towns: beyond where the line eases from a town's heights to its own (rail.ts EASE). */
const between = (p: P3) => away(p[0], p[2]) > 500;

const run = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[2] - a[2]);
function along(e: Edge) { const c = [0]; for (let i = 1; i < e.pts.length; i++) c.push(c[i - 1]! + run(e.pts[i - 1]!, e.pts[i]!)); return c; }

/** The steepest climb over `win` metres of track, where both ends pass `keep`. */
function steepest(e: Edge, win: number, keep: (p: P3) => boolean) {
  const c = along(e);
  let worst = { g: 0, at: e.pts[0]! };
  for (let i = 0, j = 0; i < e.pts.length; i++) {
    while (j < e.pts.length - 1 && c[j]! - c[i]! < win) j++;
    const L = c[j]! - c[i]!;
    if (L < win * 0.9 || !keep(e.pts[i]!) || !keep(e.pts[j]!)) continue;
    const g = Math.abs(e.pts[j]![1] - e.pts[i]![1]) / L;
    if (g > worst.g) worst = { g, at: e.pts[i]! };
  }
  return worst;
}
const at = (p: P3) => `${p[0].toFixed(0)}, ${p[2].toFixed(0)}`;

// (Älmhult's industrial branch, the line's copy of the town's own tracks, is the steepest: 3.4 %.)
test('the line has no step: no two points next to each other more than 5 % apart in height', () => {
  for (const e of line.edges) for (let i = 1; i < e.pts.length; i++) {
    const a = e.pts[i - 1]!, b = e.pts[i]!, L = run(a, b);
    assert.ok(Math.abs(b[1] - a[1]) <= 0.05 * L + 0.02, `${e.id} at ${at(a)}: ${(b[1] - a[1]).toFixed(2)} m over ${L.toFixed(1)} m`);
  }
});

test('between the towns the main line climbs as a main line does: at most 1.2 % over 200 m, other tracks 2.5 % over 50 m', () => {
  for (const e of line.edges) {
    const main = e.kind === 'main';
    const w = steepest(e, main ? 200 : 50, between);
    const most = main ? 0.012 : 0.025;
    assert.ok(w.g <= most, `${e.id} (${e.kind}) climbs ${(w.g * 100).toFixed(2)} % at ${at(w.at)} (at most ${most * 100} %)`);
  }
});

/** The ground the far layer draws (town/far/*.bin, 50 m apart), bilinear. */
const pieces = regionPieces(region);
const blocks = new Map<string, Float32Array>();
function ground(x: number, z: number): number | null {
  const p = pieces.find((q: Box) => x >= q.minX && x < q.maxX && z >= q.minZ && z < q.maxZ) as (Box & { id: string }) | undefined;
  if (!p) return null;
  if (!blocks.has(p.id)) {
    const file = join(ROOT, 'town/far', `f${p.id}.bin`);
    if (!existsSync(file)) return null;
    blocks.set(p.id, decodeMid(new Uint8Array(readFileSync(file))).heights);
  }
  const h = blocks.get(p.id)!, n = FAR_N, step = FAR / (n - 1);
  const fx = (x - p.minX) / step, fz = (z - p.minZ) / step, i = Math.min(n - 2, Math.floor(fx)), j = Math.min(n - 2, Math.floor(fz)), u = fx - i, v = fz - j;
  const g = (a: number, b: number) => h[b * n + a]!;
  return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
}

// The far layer's ground is Copernicus' surface model, trees in it, lightly blurred, every 50 m; the
// rails take the ground's lower envelope. The largest gaps: the main line 4.7 m (in the forest
// south-west of Osby), the Olofström branch 8.7 m under the ground in the forest east of Killeberg.
test('the rails lie on the ground the far layer draws: main tracks within 6 m of it, others within 10 m', () => {
  let seen = 0;
  for (const e of line.edges) for (const p of e.pts) {
    const g = ground(p[0], p[2]);
    if (g == null) continue;
    seen++;
    const most = e.kind === 'main' ? 6 : 10;
    assert.ok(Math.abs(p[1] - g) <= most, `${e.id} (${e.kind}) at ${at(p)}: rail ${p[1].toFixed(1)} m, ground ${g.toFixed(1)} m (at most ${most} m apart)`);
  }
  assert.ok(seen > 1000, `only ${seen} points of the line over a far block`);
});

test('where a town has tracks of its own, the line has their heights: main tracks, where trains run, within 1.2 m, others within 2 m', () => {
  // only the towns the line runs through (Lönsboda's tracks are a branch of their own, off the line)
  const onLine = built.filter((t) => line.edges.some((e) => e.pts.some((p) => p[0] >= t.minX && p[0] < t.maxX && p[2] >= t.minZ && p[2] < t.maxZ)));
  assert.ok(onLine.length >= 4, `the line runs through only ${onLine.map((t) => t.name).join(', ')}`);
  for (const t of onLine) {
    const town = JSON.parse(readFileSync(townFile(t.name), 'utf8')) as { edges: Edge[] };
    const mine = new Map<string, number>();
    for (const e of line.edges) for (const p of e.pts) mine.set(`${Math.round(p[0])},${Math.round(p[2])}`, p[1]);

    let shared = 0;
    for (const e of town.edges) for (const p of e.pts) {
      const y = mine.get(`${Math.round(p[0])},${Math.round(p[2])}`);
      if (y == null) continue;
      shared++;
      const most = e.kind === 'main' ? 1.2 : 2;
      assert.ok(Math.abs(y - p[1]) <= most, `${t.name}, ${e.id} (${e.kind}) at ${at(p)}: the town's rail ${p[1]} m, the line's ${y} m (at most ${most} m apart)`);
    }
    assert.ok(shared > 100, `${t.name}: only ${shared} points shared with the line`);
  }
});
