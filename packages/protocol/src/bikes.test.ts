import test from 'node:test';
import assert from 'node:assert/strict';
import { bikeHomeX, bikeHomeZ, bikeId, isBikeId } from './bikes.ts';

test("a place's id tells where it is", () => {
  for (const [x, z] of [[241.5, -248.2], [-1205.07, 98.42], [0.02, -0.02], [-0.01, -0.01], [1999.9, -2500.3], [-249.9, 249.9]] as const) {
    const id = bikeId(x, z);
    assert.ok(isBikeId(id));
    assert.ok(Number.isSafeInteger(id));
    assert.ok(Math.abs(bikeHomeX(id) - x) < 0.0501, `${x}: ${bikeHomeX(id)}`);
    assert.ok(Math.abs(bikeHomeZ(id) - z) < 0.0501, `${z}: ${bikeHomeZ(id)}`);
    assert.equal(bikeId(bikeHomeX(id), bikeHomeZ(id)), id);
  }
  assert.notEqual(bikeId(10, 10), bikeId(10.75, 10));
  for (const bad of [-1, 1.5, NaN, Infinity, 2 ** 45]) assert.equal(isBikeId(bad), false);
});
