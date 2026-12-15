import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HAND_PLACED, withoutHandPlaced } from './hand-placed.ts';
import { TILES } from './paths.ts';
import type { Thing } from './street-things.ts';

const rack = (x: number, z: number): Thing => ({ k: 'rack', p: [x, z], a: 0 });
const entry = { tile: '+0_+0', k: 'rack' as const, at: [10, -10] as [number, number], by: 'tile.tsx', instead: 'hoops' };

test('a thing the tile places itself is left to it, its neighbours stay', () => {
  const near = rack(11, -10), other = rack(30, -10), shelter: Thing = { k: 'shelter', p: [10, -10], a: 0 };
  const r = withoutHandPlaced([near, other, shelter], [entry]);
  assert.deepEqual(r.things, [other, shelter]);
  assert.deepEqual(r.unmatched, []);
});

test('an entry takes one thing, and one that matches nothing is told of', () => {
  assert.deepEqual(withoutHandPlaced([rack(10, -10), rack(12, -10)], [entry]).things, [rack(12, -10)]);
  assert.deepEqual(withoutHandPlaced([rack(20, -10)], [entry]).unmatched, [entry]);
});

test('what stands there instead is still placed by the tile', () => {
  for (const e of HAND_PLACED) assert.ok(existsSync(join(TILES, e.tile, e.by)), `${e.tile}/${e.by} is gone: so is its line in HAND_PLACED`);
});

test('no thing of an entry is in the committed data', () => {
  for (const e of HAND_PLACED) {
    const { things } = JSON.parse(readFileSync(join(TILES, e.tile, 'streets.gen.json'), 'utf8')) as { things: Thing[] };
    assert.deepEqual(withoutHandPlaced(things, [e]).unmatched, [e], `${e.tile}: ${e.k} at ${e.at}`);
  }
});
