import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVERY, OUT, alongPaths } from './path-lamps.ts';
import type { XZ } from './osm.ts';

const path = { way: 'w1', width: 2, pts: [[0, 0], [60, 0], [112, 0]] as XZ[] }, anywhere = () => true;

test('evenly along a path, beside it, looking at it', () => {
  const l = alongPaths([path], [], anywhere);
  assert.deepEqual(l.map((p) => p[0]), [14, 42, 70, 98]);
  for (const [, z, a] of l) { assert.equal(Math.abs(z), 1 + OUT); assert.ok(Math.cos(a) * z < 0); }
});
test('on the side with room, a step on where there is none, and none by a street\'s lamp', () => {
  assert.ok(alongPaths([path], [], (_, z) => z < 0).every((p) => p[1] < 0));
  assert.equal(alongPaths([path], [], (x) => Math.abs(x - 42) > 2.5)[1]![0], 45);
  assert.deepEqual(alongPaths([path], [[14, 5]], anywhere).map((p) => p[0]), [42, 70, 98]);
});
test('two paths side by side share theirs', () => {
  const l = alongPaths([path, { ...path, way: 'w2', pts: [[0, 6], [112, 6]] }], [], anywhere);
  for (const [i, p] of l.entries()) for (const q of l.slice(i + 1)) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > EVERY * 0.7);
});
