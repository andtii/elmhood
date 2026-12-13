// Traffic's tile keys (graph.ts) for every tile of the region: each comes back as its own tile, no
// two alike, in the same range as every other tile id (protocol bodies.ts). Osby and Lönsboda lie
// beyond ±64 tiles, where keys once folded onto other tiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keyTx, keyTy, tileKey, TILE_BIAS, TILE_SPAN } from './graph.ts';
import { TILE_BIAS as P_BIAS, TILE_SPAN as P_SPAN } from '../../protocol/src/bodies.ts';

const region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8')) as { minX: number; maxX: number; minZ: number; maxZ: number };

test('every tile of the region has a key of its own that comes back as that tile', () => {
  const seen = new Set<number>();
  let n = 0;
  for (let tx = Math.floor(region.minX / 250); tx <= Math.ceil(region.maxX / 250) - 1; tx++)
    for (let ty = Math.floor(-region.maxZ / 250); ty <= Math.ceil(-region.minZ / 250) - 1; ty++) {
      const k = tileKey((tx + 0.5) * 250, -(ty + 0.5) * 250);
      assert.deepEqual([keyTx(k), keyTy(k)], [tx, ty]);
      assert.ok(!seen.has(k), `${tx},${ty} shares key ${k}`);
      seen.add(k);
      n++;
    }
  assert.ok(n > 30000);
});

test('the same tile range as every tile id', () => {
  assert.equal(TILE_BIAS, P_BIAS);
  assert.equal(TILE_SPAN, P_SPAN);
});
