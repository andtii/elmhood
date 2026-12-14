// The towns' own tracks beyond their boxes run at the line's heights (rail-seam.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lineHeight, meetLine } from './rail-seam.ts';
import { LINE_TOWNS } from './line.ts';
import { areaKey } from './town-tiles.ts';
import type { Region } from './region.ts';

type P3 = [number, number, number];
const ROOT = join(import.meta.dirname, '../../..');

test('the height of the line: along its nearest track, none away from it', () => {
  const t: P3[][] = [[[0, 10, 0], [0, 12, 100]], [[5, 20, 0], [5, 20, 100]]];
  assert.equal(lineHeight(t, 0.5, 50), 11);
  assert.equal(lineHeight(t, 4, 50), 20);
  assert.equal(lineHeight(t, 20, 50), null);
});

test('only what lies outside the box moves, and doing it twice changes nothing', () => {
  const box = { minX: -50, maxX: 50, minZ: -100, maxZ: 100 }, line: P3[][] = [[[0, 10, -500], [0, 10, 500]]];
  const net = { nodes: [{ x: 0, y: 11, z: 300 }, { x: 0, y: 11, z: 0 }, { x: 40, y: 11, z: 300 }], edges: [{ id: 'a', pts: [[0, 11, 0], [0, 11, 99], [0, 11, 300]] as P3[] }] };
  const out = meetLine(net, line, box);
  assert.deepEqual(out.nodes.map((n) => n.y), [10, 11, 11]); // the last: the line has no track there
  assert.deepEqual(out.edges[0]!.pts.map((p) => p[1]), [11, 11, 10]);
  assert.deepEqual(meetLine(out, line, box), out);
  assert.equal(net.nodes[0]!.y, 11);
});

test('every town on the line hands a train over without a step, and no track of it bends at its box', () => {
  const read = (f: string) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
  const tracks = (read('town/line.gen.json').edges as { pts: P3[] }[]).map((e) => e.pts);
  let met = 0;
  for (const t of (read('town/region.json') as Region).towns.filter((v) => LINE_TOWNS.includes(v.name))) {
    const f = t.name === 'Älmhult' ? 'town/rail.gen.json' : `town/areas/${areaKey(t.name)}/rail.gen.json`;
    if (!existsSync(join(ROOT, f))) continue;
    const net = read(f) as { nodes: { id: string; x: number; y: number; z: number; kind: string }[]; edges: { id: string; pts: P3[] }[] };
    for (const n of net.nodes.filter((v) => v.kind === 'border')) {
      const h = lineHeight(tracks, n.x, n.z);
      if (h === null) continue;
      met++;
      assert.ok(Math.abs(h - n.y) < 0.05, `${t.name} ${n.id}: ${n.y} against the line's ${h}`);
    }
    for (const e of net.edges) for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1]!, b = e.pts[i]!, run = Math.hypot(b[0] - a[0], b[2] - a[2]), out = (p: P3) => p[0] < t.minX || p[0] > t.maxX || p[2] < t.minZ || p[2] > t.maxZ;
      if (out(a) !== out(b)) assert.ok(Math.abs(b[1] - a[1]) < 0.12 + run * 0.015, `${t.name} ${e.id} at ${a}: ${b}`);
    }
  }
  assert.ok(met >= 10, `${met} ends on the line`);
});
