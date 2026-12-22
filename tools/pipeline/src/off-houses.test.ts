import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, type RoadsJson } from '../../../packages/traffic/src/graph.ts';
import { ROOT } from './paths.ts';
import { almhultTileIds } from './town-tiles.ts';
import { AIR, CAR, laneOff, offHouses } from './off-houses.ts';
import { nearestOnSeg, outsideDist } from '../../../packages/protocol/src/segment.ts';

type XZ = [number, number];
const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** A street 100 m along x. */
const street = (o: object = {}) => ({ way: 'w1', kind: 'residential', lanes: 2, oneway: false, width: 6.5, drivable: true, pts: [[0, 0], [100, 0]] as XZ[], ...o });
const need = laneOff(street()) + CAR + AIR;
/** The least there is from the line to a house. */
const clear = (pts: XZ[], h: XZ[]) => {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) for (let k = 0; k <= 50; k++) d = Math.min(d, outsideDist(h, pts[i - 1]![0] + ((pts[i]![0] - pts[i - 1]![0]) * k) / 50, pts[i - 1]![1] + ((pts[i]![1] - pts[i - 1]![1]) * k) / 50));
  return d;
};
const aside = (pts: XZ[]) => Math.max(...pts.map(([, z]) => Math.abs(z)));

test('a street too close to a house gives way, no more than it takes, and is back within a short stretch', () => {
  for (const side of [1, -1]) {
    const h = side > 0 ? box(40, 1.5, 60, 10) : box(40, -10, 60, -1.5), pts = offHouses(street(), [h]);
    assert.ok(Math.abs(clear(pts, h) - need) < 0.1, `${clear(pts, h)}`);
    assert.ok(Math.abs(aside(pts) - (need - 1.5)) < 0.1);
    assert.ok(pts.every(([x, z]) => z === 0 || (x > 25 && x < 75 && Math.sign(z) === -side)));
    assert.deepEqual([pts[0], pts.at(-1)], [[0, 0], [100, 0]]);
  }
});
test('between two houses it goes in the middle, and never nearer to the other one', () => {
  const a = box(40, 1.5, 60, 10), b = box(40, -10, 60, -4), pts = offHouses(street(), [a, b]);
  assert.ok(Math.abs(clear(pts, a) - 2.75) < 0.1 && Math.abs(clear(pts, b) - 2.75) < 0.1);
  // one beside where it eases back
  const c = box(20, -9, 34, -3.2), eased = offHouses(street(), [a, c]);
  assert.ok(clear(eased, c) > need - 0.1, `${clear(eased, c)}`);
});
test('the very same line where nothing is in the way, or nothing may move it', () => {
  const near = box(40, 1.5, 60, 10);
  for (const [why, e, h] of [
    ['clear', street(), box(40, need + 0.1, 60, 10)], ['a hair too close', street(), box(40, need - 0.1, 60, 10)], ['a passage through the house', street(), box(40, -5, 60, 5)],
    ['no cars', street({ kind: 'service' }), near], ['a path', street({ drivable: false }), near], ['a bridge', street({ bridge: true }), near], ['measured by hand', street({ way: 'w4451993' }), near],
  ] as const) assert.equal(offHouses(e, [h]), e.pts, why);
});
test('the junctions stay', () => {
  const pts = offHouses(street({ pts: [[0, 0], [30, 0]] }), [box(0, 1.5, 30, 10)]);
  assert.deepEqual([pts[0], pts.at(-1)], [[0, 0], [30, 0]]);
  assert.ok(nearestOnSeg(15, -(need - 1.5), pts[Math.floor(pts.length / 2) - 1]!, pts[Math.floor(pts.length / 2)]!).d < 0.3);
});

test('it never jerks from side to side: no bend over 25 degrees, whatever stands on both sides', () => {
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const across = [box(20, 1.2, 40, 9), box(40.8, -9, 60, -1.2)];
  for (let n = 0; n < 200; n++) {
    const houses = n ? Array.from({ length: 6 }, () => { const x = chance() * 90, z = 1 + chance() * 3, l = 3 + chance() * 15; return chance() < 0.5 ? box(x, z, x + l, z + 8) : box(x, -z - 8, x + l, -z); }) : across;
    const pts = offHouses(street(), houses), way = (i: number) => Math.atan2(pts[i]![1] - pts[i - 1]![1], pts[i]![0] - pts[i - 1]![0]);
    for (let i = 1; i < pts.length; i++) for (let j = i + 1; j < pts.length && pts[j - 1]![0] - pts[i]![0] < 2; j++) assert.ok(Math.abs(way(j) - way(i)) < (25 * Math.PI) / 180, `${n}: ${JSON.stringify(pts)}`);
  }
});

/** Houses a car still touches; the list only gets shorter. Five stand by short cross pieces between two houses, where the
 *  turn at the junction cuts the corner; Almgårdsvägen's two are 2.4 m from each other in the map; one is by Oxtorget's turn. */
const LEFT = new Set(['w1086056118', 'w1086056119', 'w1086056155', 'w1086057286', 'w1086057287', 'w552103043', 'w552103046', 'w1408888414']);
test('no car in Älmhult drives through a house: the roads as they are built', () => {
  const g = buildGraph(JSON.parse(readFileSync(join(ROOT, 'town/roads.gen.json'), 'utf8')) as RoadsJson), cells = new Map<string, { id: string; f: XZ[] }[]>(), hit = new Set<string>();
  const at = (x: number, z: number) => `${Math.floor(x / 20)} ${Math.floor(z / 20)}`;
  for (const id of almhultTileIds(ROOT)) for (const b of (JSON.parse(readFileSync(join(ROOT, 'town/tiles', id, 'tile.gen.json'), 'utf8')) as { buildings: { id: string; kind: string; footprint: XZ[] }[] }).buildings) {
    if (b.kind === 'roof' || b.kind === 'carport') continue;
    const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
    for (let x = Math.min(...xs) - 1; x < Math.max(...xs) + 21; x += 20) for (let z = Math.min(...zs) - 1; z < Math.max(...zs) + 21; z += 20) { const l = cells.get(at(x, z)), h = { id: b.id, f: b.footprint }; if (l) l.push(h); else cells.set(at(x, z), [h]); }
  }
  for (const p of g.paths) for (let i = 1; i < p.xs.length; i++) {
    const [ax, az, bx, bz] = [p.xs[i - 1]!, p.zs[i - 1]!, p.xs[i]!, p.zs[i]!], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * 2));
    for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; for (const h of cells.get(at(x, z)) ?? []) if (!hit.has(h.id) && outsideDist(h.f, x, z) < CAR - 0.05) hit.add(h.id); }
  }
  assert.deepEqual([...hit].filter((id) => !LEFT.has(id)), []);
  assert.deepEqual([...LEFT].filter((id) => !hit.has(id)), [], 'no longer touched: take it off the list');
});
