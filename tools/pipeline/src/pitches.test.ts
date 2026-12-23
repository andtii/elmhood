import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, pitchesOf } from './pitches.ts';
import type { XZ } from './osm.ts';

const turned = (hl: number, hw: number, a: number): XZ[] => [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, v]) => [100 + u! * Math.cos(a) - v! * Math.sin(a), 50 + u! * Math.sin(a) + v! * Math.cos(a)]);

test('the box of a pitch: its middle, its long side\'s way, half its sides', () => {
  assert.deepEqual(boxOf(turned(50, 30, 0.4)), [100, 50, 0.4, 50, 30]);
  // (mapped from the short side)
  assert.deepEqual(boxOf(turned(30, 50, 0.4)), [100, 50, -1.17, 50, 30]);
});
test('the games we have something for, by the map\'s words; no other, and none that isn\'t a box', () => {
  const of = (sport: string | undefined, outer = turned(20, 10, 0)) => pitchesOf([{ id: 'w1', tags: { leisure: 'pitch', ...(sport ? { sport } : {}) }, outer }]).map((p) => p.s);
  assert.deepEqual(of('soccer;basketball'), ['fb']);
  assert.deepEqual(of('basketball; football'), ['fb']);
  assert.deepEqual(of('tennis'), ['t']);
  assert.deepEqual(of('beachvolleyball'), []);
  assert.deepEqual(of(undefined), []);
  assert.deepEqual(of('soccer', [[0, 0], [100, 0], [0, 80]]), []);
});
