import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorsUp } from './floors.ts';
import type { GenBuilding, GenTile } from './types.ts';

// ground at 100, a ridge of 100.6 along x = 10
const terrain = { step: 5, n: 5, origin: [0, 0], heights: Array.from({ length: 25 }, (_, i) => (i % 5 === 2 ? 100.6 : 100)) } as unknown as GenTile['terrain'][0];
const house = (x: number, o: Partial<GenBuilding> = {}) => ({ id: 'w1', footprint: [[x, 6], [x + 4, 6], [x + 4, 12], [x, 12]], base: 100.05, height: 3, heightSource: 'laser', ...o }) as GenBuilding;
const up = (b: GenBuilding, keep = false) => { const [o] = floorsUp([b], terrain, () => keep); return [o!.base, o!.height]; };

test('a floor under the ground as it is drawn is raised to it, its measured eaves where they were', () => {
  assert.deepEqual(up(house(8)), [100.65, 2.4]);
  assert.deepEqual(up(house(8, { heightSource: 'default' })), [100.65, 3], 'no eaves were measured: as high as it was');
  assert.deepEqual(up(house(8, { height: 2.5 })), [100.65, 2.2], 'never lower than one can stand');
});

test('one that is well, seen or drawn by hand stays', () => {
  assert.deepEqual(up(house(0)), [100.05, 3]);
  assert.deepEqual(up(house(8, { base: 100.4 })), [100.4, 3], 'the plinth takes it');
  assert.deepEqual(up(house(8, { foot: 0.2 })), [100.05, 3]);
  assert.deepEqual(up(house(8), true), [100.05, 3]);
});
