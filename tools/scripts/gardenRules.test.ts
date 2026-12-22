import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Garden } from '../../apps/client/src/world/gardens/plan.ts';
import { gardenFaults, type Gardens } from './gardenRules.ts';

const box = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// a house 10 by 8 with its door to the south (+z), a path from it and a drive beside it
const garden = (o: Partial<Garden> = {}): Garden => ({
  id: 'w1', plot: box(-15, -15, 15, 12), fences: [], things: [], doors: [{ x: 0, z: 4.3, r: 0.5 }],
  strips: [{ a: [0, 4.3], b: [0, 12], w: 1.2, kind: 'path', v: 0 }, { a: [8, 1], b: [8, 12], w: 2.8, kind: 'drive', v: 0 }], ...o,
});
const kinds = (g: Garden, o: Partial<Gardens> = {}) => gardenFaults('+0_+0', {
  gardens: [g], houses: [{ id: 'w1', kind: 'house', footprint: box(-5, -4, 5, 4) }], barriers: [], bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, ground: () => 0, parking: () => false, walked: () => false, yard: () => false, ...o,
}).map((f) => f.kind).sort();
const fence = (...pts: [number, number][]) => ({ fences: [{ kind: 'hedge' as const, h: 1, v: 0, pts }] });
const thing = (kind: 'shed' | 'car' | 'bush', x: number, z: number, yaw = 0) => ({ things: [{ kind, x, z, yaw, s: 1, v: 0 }] });

test('a garden as it should be has no faults', () => {
  assert.deepEqual(kinds(garden({ ...fence([-14, 11], [-1, 11]), ...thing('car', 8, 7) })), []);
});
test('fences: through a house, over a path, in the neighbour\'s plot, beside another, in a car park', () => {
  assert.deepEqual(kinds(garden(fence([-14, 0], [6, 0]))), ['fence-house']);
  assert.deepEqual(kinds(garden(fence([-14, 11], [3, 11]))), ['fence-way']);
  assert.deepEqual(kinds(garden(fence([-14, 11], [-2, 11])), { gardens: [garden(fence([-14, 11], [-2, 11])), garden({ id: 'w2', plot: box(-14, 5, -4, 20), doors: [] })] }), ['fence-plot']);
  assert.deepEqual(kinds(garden(fence([-14, 11], [-2, 11])), { barriers: [{ id: 'w9', kind: 'fence', pts: [[-20, 11.5], [-2, 11.5]] }] }), ['fence-double']);
  assert.deepEqual(kinds(garden(fence([-14, 11], [-2, 11])), { parking: (x) => x < -8 }), ['in-parking']);
});
test('things: in a house, in the drive, on a pavement, on a slope', () => {
  assert.deepEqual(kinds(garden(thing('shed', -6, 0))), ['thing-house']);
  assert.deepEqual(kinds(garden(thing('bush', 8, 8))), ['thing-way']);
  assert.deepEqual(kinds(garden(thing('bush', -8, 8)), { walked: (_, z) => z > 7 }), ['thing-pavement']);
  assert.deepEqual(kinds(garden(thing('shed', -10, 8)), { ground: (x) => x * 0.5 }), ['thing-slope']);
});
test('ways: a car longer than its drive, a drive up to a wall without a garage door, a door with no path', () => {
  assert.deepEqual(kinds(garden(thing('car', 8, 11))), ['car-out']);
  const drive = { a: [3, 4.3] as [number, number], b: [3, 12] as [number, number], w: 2.8, kind: 'drive' as const, v: 0 }, path = garden().strips[0]!;
  assert.deepEqual(kinds(garden({ strips: [path, drive] })), ['drive-wall']);
  assert.deepEqual(kinds(garden({ strips: [path, drive], doors: [{ x: 0, z: 4.3, r: 0.5 }, { x: 3, z: 4.3, r: 1.2 }] })), []);
  assert.deepEqual(kinds(garden({ strips: [] })), ['path-door']);
  assert.deepEqual(kinds(garden({ strips: [] }), { yard: () => true }), []);
});
