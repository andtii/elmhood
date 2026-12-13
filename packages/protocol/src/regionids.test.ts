// Every tile of the region names itself in the ids that carry a tile: loose props' body ids
// (bodies.ts) and bicycles' places (bikes.ts). Osby and Lönsboda lie beyond ±64 tiles, where
// these ids stopped once (7 bits a coordinate).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOUNDS, PER_TILE_IDS, propId, propIndex, propTileX, propTileY } from './bodies.ts';
import { bikeHomeX, bikeHomeZ, bikeId, isBikeId } from './bikes.ts';

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8')) as Box & { towns: (Box & { name: string })[] };
/** Every tile (tx, ty) of a box, as tiles are cut (grid.ts). */
function* tilesOf(b: Box) {
  for (let tx = Math.floor(b.minX / 250); tx <= Math.ceil(b.maxX / 250) - 1; tx++)
    for (let ty = Math.floor(-b.maxZ / 250); ty <= Math.ceil(-b.minZ / 250) - 1; ty++) yield [tx, ty] as const;
}

test('every tile of the region gives prop ids that come back as the same tile and index, in 24 bits, no two alike', () => {
  const seen = new Set<number>();
  let n = 0;
  for (const [tx, ty] of tilesOf(region)) {
    for (const k of [0, 39, PER_TILE_IDS - 1]) {
      const id = propId(tx, ty, k);
      assert.ok(id >= 0 && id < 2 ** 24, `${tx},${ty},${k}: ${id}`);
      assert.deepEqual([propTileX(id), propTileY(id), propIndex(id)], [tx, ty, k]);
      assert.ok(!seen.has(id), `${tx},${ty},${k}: ${id} twice`);
      seen.add(id);
    }
    n++;
  }
  assert.ok(n > 30000, `${n} tiles`);
  // the towns' tiles are in it: Osby's and Lönsboda's too
  for (const t of region.towns) for (const [tx, ty] of tilesOf(t)) assert.equal(propTileY(propId(tx, ty, 0)), ty, t.name);
});

test('a prop index or a tile beyond what an id holds throws (when a tile is built), never wraps', () => {
  assert.throws(() => propId(0, 0, PER_TILE_IDS));
  assert.throws(() => propId(0, 0, -1));
  assert.throws(() => propId(128, 0, 0));
  assert.throws(() => propId(0, -129, 0));
});

test('every tile of the region gives bicycle places that come back where they are, no two tiles alike', () => {
  const tiles = new Set<number>();
  for (const [tx, ty] of tilesOf(region)) {
    for (const [fx, fz] of [[0.05, 0.05], [0.5, 0.5], [0.95, 0.95]]) {
      const x = (tx + fx) * 250, z = -(ty + 1 - fz) * 250;
      const id = bikeId(x, z);
      assert.ok(isBikeId(id) && id < Number.MAX_SAFE_INTEGER, `${tx},${ty}`);
      assert.ok(Math.abs(bikeHomeX(id) - x) <= 0.1 && Math.abs(bikeHomeZ(id) - z) <= 0.1, `${tx},${ty}: ${bikeHomeX(id)},${bikeHomeZ(id)} for ${x},${z}`);
    }
    const key = Math.floor(bikeId((tx + 0.5) * 250, -(ty + 0.5) * 250) / (2500 * 2500));
    assert.ok(!tiles.has(key), `${tx},${ty} shares a key`);
    tiles.add(key);
  }
});

test('loose bodies may be anywhere in the region (its towns have props too)', () => {
  assert.ok(BOUNDS.minX <= region.minX && BOUNDS.maxX >= region.maxX && BOUNDS.minZ <= region.minZ && BOUNDS.maxZ >= region.maxZ);
});
