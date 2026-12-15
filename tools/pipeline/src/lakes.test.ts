import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { TOWN } from './paths.ts';
import { farBlocks, lakeAt, lakeLevels, SPREAD } from './build-lakes.ts';

test('every lake of the far blocks over a square kilometre lies at one level, Möckeln all the way north too', async () => {
  // (one that doesn't has the ground of two models: a far block made new beside an older one, see build-far.ts --ground)
  const out = lakeLevels(await farBlocks(join(TOWN, 'far')));
  assert.deepEqual(out.lakes.filter((l) => l.pixels > 10000 && l.spread > SPREAD).map((l) => `${l.x}, ${l.z}: ${l.spread} m`), []);
  const south = lakeAt(5, -4995, out), north = lakeAt(3325, -18175, out);
  // Lantmäteriet's level (Copernicus had 134): what most of the lake has, the east brought down to it (lake-squares.ts)
  assert.equal(south, 136.38);
  assert.equal(north, south);
});
