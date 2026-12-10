// The committed bays (town/tiles/*/streets.gen.json): no parked car stands where the traffic drives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph } from '../../../packages/traffic/src/graph.ts';
import { TILES, TOWN } from './paths.ts';
import { KEEP_FREE } from './parking-fixes.ts';
import { bays, kerbside, lineDist, type Bays } from './streets.ts';

const rows = readdirSync(TILES).flatMap((id) => {
  const f = join(TILES, id, 'streets.gen.json');
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')).bays ?? []) as Bays[] : [];
});
const cars = rows.flatMap((r) => r.at.filter((_, i) => !r.no?.includes(i)).map((c) => ({ r, c })));

test('parked cars stay out of every lane the traffic drives in', () => {
  const graph = buildGraph(JSON.parse(readFileSync(join(TOWN, 'roads.gen.json'), 'utf8')));
  const cell = (x: number, z: number) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  const near = new Map<string, { r: Bays; c: [number, number, number] }[]>();
  for (const k of cars) {
    const id = cell(k.c[0], k.c[1]);
    near.set(id, [...(near.get(id) ?? []), k]);
  }
  let worst = Infinity;
  for (const p of graph.paths) for (let i = 0; i + 1 < p.xs.length; i++) {
    const dx = p.xs[i + 1] - p.xs[i], dz = p.zs[i + 1] - p.zs[i], n = Math.max(1, Math.ceil(Math.hypot(dx, dz)));
    for (let k = 0; k <= n; k++) {
      const x = p.xs[i] + (dx * k) / n, z = p.zs[i] + (dz * k) / n;
      for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const { c: [cx, cz, a] } of near.get(cell(x + gx * 20, z + gz * 20)) ?? []) {
        const u = Math.abs((x - cx) * Math.sin(a) + (z - cz) * Math.cos(a)) - 2.35, v = Math.abs((x - cx) * Math.cos(a) - (z - cz) * Math.sin(a)) - 0.95;
        worst = Math.min(worst, Math.hypot(Math.max(0, u), Math.max(0, v)));
      }
    }
  }
  assert.ok(worst > 1.05, `a lane's middle runs ${worst.toFixed(2)} m from a parked car`);
});

test('IKEA\'s and the station\'s west car park have bays, clear of what is planted there', () => {
  for (const [id, least] of [['w343319388', 150], ['w1409336374', 50]] as const)
    assert.ok(cars.filter((k) => k.r.id === id && k.r.use === 'station').length >= least, id);
  for (const { c: [x, z, a], r } of cars) for (const k of KEEP_FREE) for (const u of [-2.3, 0, 2.3])
    assert.ok(lineDist([x + Math.sin(a) * u, z + Math.cos(a) * u], k.pts) > k.r - 0.1, `${r.id} at ${x}, ${z}: ${k.why}`);
});

test('an aisle in no mapped car park gets rows on asphalt of their own, off the lawns', () => {
  const aisle = { id: 'w9:0', way: 'w9', pts: [[0, 0], [30, 0]], kind: 'service', width: 5, drivable: true } as never;
  const all = { areas: [], roads: [aisle], buildings: [], aisles: new Set(['w9']) };
  const both = bays(all);
  assert.equal(both.rows[0].at.length, 24);
  assert.equal(both.aprons.length, 2);
  const lawn = bays({ ...all, soft: [[[-5, 2], [35, 2], [35, 20], [-5, 20]]] });
  assert.equal(lawn.rows[0].at.length, 12);
  assert.equal(bays({ ...all, aisles: new Set() }).rows.length, 0);
});

test('cars park along a street only where it is mapped and clear', () => {
  const street = { id: 'w8:0', way: 'w8', from: 'a', to: 'b', pts: [[0, 0], [60, 0]], kind: 'residential', width: 12, drivable: true, parking: 'right' };
  const g = (e: object) => ({ edges: [e], nodes: [] }) as never;
  const r = kerbside(g(street), [], () => true);
  assert.equal(r.length, 1);
  assert.ok(r[0].at.every(([, z]) => z > 4));   // right of heading east is south (+z)
  assert.equal(kerbside(g({ ...street, parking: undefined }), [], () => true).length, 0);
  assert.equal(kerbside(g(street), [], () => false).length, 0);
  assert.ok(kerbside(g(street), [[30, 0]], () => true)[0].at.every(([x]) => Math.abs(x - 30) > 8));
});
