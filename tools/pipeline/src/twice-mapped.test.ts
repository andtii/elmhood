import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { XZ } from './osm.ts';
import { twiceMapped } from './twice-mapped.ts';

const box = (id: string, x: number, z: number, w: number, d: number, kind = 'yes') => ({ id, kind, footprint: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]] as XZ[] });

test('of a building that is there twice the first stays', () => {
  assert.deepEqual([...twiceMapped([box('w2', 0.3, 0.2, 10, 6), box('w1', 0, 0, 10, 6)])], ['w2']);
  assert.deepEqual([...twiceMapped([box('w3', 0, 0, 10, 6), box('w1', 0, 0, 10, 6), box('w2', 0, 0, 10, 6)])].sort(), ['w2', 'w3']);
});
test('one drawn by hand stays, whichever it is', () => assert.deepEqual([...twiceMapped([box('w1', 0, 0, 10, 6), box('w2', 0, 0, 10, 6)], (id) => id === 'w2')], ['w1']));
test('a neighbour, a shed in a house and a roof over one are no doubles', () => {
  assert.equal(twiceMapped([box('w1', 0, 0, 10, 6), box('w2', 9, 0, 10, 6), box('w3', 1, 1, 3, 3), box('w4', 0, 0, 10, 6, 'roof')]).size, 0);
});
test('no building stands twice in any tile', () => {
  const dir = join(import.meta.dirname, '../../../town/tiles'), found: string[] = [];
  for (const id of readdirSync(dir)) found.push(...twiceMapped(JSON.parse(readFileSync(join(dir, id, 'tile.gen.json'), 'utf8')).buildings));
  assert.deepEqual(found, []);
});
