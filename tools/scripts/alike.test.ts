import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alike, family, gardenTraits, yardTraits } from './alike.ts';

test('colours by family', () => {
  for (const [hex, f] of [['#84291c', 'red'], ['#f1eee4', 'white'], ['#e6d296', 'yellow'], ['#8f9ba0', 'grey'], ['#1e1f21', 'black'], ['#5b4636', 'brown'], ['#2f4a36', 'green']] as const) assert.equal(family(hex), f, hex);
  for (const [hex, f] of [['#3c3d3f', 'dark'], ['#8c5a46', 'red'], ['#a0644a', 'red']] as const) assert.equal(family(hex, true), f, hex);
});

test('neighbours are counted, what nobody has said is not, nor homes of one row', () => {
  const h = (x: number, roof?: string, row?: string) => ({ x, z: 0, row, traits: { roof } });
  const of = (l: Parameters<typeof alike>[0]) => alike(l)[0]!;
  assert.deepEqual([of([h(0, 'red'), h(20, 'red'), h(40, 'dark')])].map((c) => [c.pairs, c.same]), [[6, 2 / 6]]);
  assert.equal(of([h(0, 'red'), h(20), h(100, 'red')]).pairs, 0);
  assert.equal(of([h(0, 'red', 'r'), h(20, 'red', 'r')]).pairs, 0);
  assert.equal(of([h(0, 'red'), h(20, 'dark')]).chance, 0.5);
});

test('a garden goes by the most of what runs along its street, drives and paths apart', () => {
  assert.deepEqual(gardenTraits({ street: [{ drive: 'slabs', m: 9 }, { fence: 0.9, m: 4 }, { stones: 0.5, behind: 1, m: 5 }, { fence: 0.9, m: 3 }], right: { hedge: 1 } }), { street: 'fence', sides: 'hedge', drive: 'slabs' });
  assert.deepEqual(gardenTraits({}), { street: 'open', sides: 'open', drive: 'none' });
  assert.deepEqual(yardTraits({ yard: { street: { wall: 0.4 }, drive: false, paving: 'gravel' }, garageDoor: '#ffffff' }), { street: 'wall', sides: 'open', drive: 'gravel' });
});
