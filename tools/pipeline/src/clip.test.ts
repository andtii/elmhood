import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipPolygon, clipPolyline } from './clip.ts';

const box = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };

test('polygon fully inside is unchanged', () => {
  const r: [number, number][] = [[1, 1], [5, 1], [5, 5]];
  assert.deepEqual(clipPolygon(r, box), r);
});

test('polygon straddling an edge is cut', () => {
  const out = clipPolygon([[-5, 2], [5, 2], [5, 8], [-5, 8]], box);
  assert.ok(out.every(([x]) => x >= 0));
  assert.equal(out.length, 4);
});

test('polyline through the box keeps only the inside piece', () => {
  assert.deepEqual(clipPolyline([[-5, 5], [15, 5]], box), [[[0, 5], [10, 5]]]);
});

test('polyline leaving and re-entering gives two pieces', () => {
  const pieces = clipPolyline([[2, 2], [2, 20], [8, 20], [8, 2]], box);
  assert.equal(pieces.length, 2);
});
