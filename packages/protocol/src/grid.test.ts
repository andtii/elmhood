import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tileId, parseTileId, tileOfWorld, tileBounds, tilesAround } from './grid.ts';

test('tile ids round-trip', () => {
  assert.equal(tileId(3, -2), '+3_-2');
  assert.equal(tileId(0, 0), '+0_+0');
  assert.deepEqual(parseTileId('-4_+1'), { tx: -4, ty: 1 });
});

test('world to tile: north is -z', () => {
  assert.deepEqual(tileOfWorld(10, -10), { tx: 0, ty: 0 });
  assert.deepEqual(tileOfWorld(-1, 1), { tx: -1, ty: -1 });
  assert.deepEqual(tileOfWorld(260, -600), { tx: 1, ty: 2 });
});

test('bounds contain their points', () => {
  const b = tileBounds(1, 2);
  assert.deepEqual(b, { minX: 250, maxX: 500, minZ: -750, maxZ: -500 });
});

test('neighbourhood', () => {
  assert.equal(tilesAround({ tx: 0, ty: 0 }, 1).length, 9);
});
