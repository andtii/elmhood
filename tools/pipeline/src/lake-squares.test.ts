import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelLakes, splitLakes } from './lake-squares.ts';

const lake = (x0: number, x1: number, z0: number, z1: number) => { const l: [number, number][] = []; for (let x = x0 + 5; x < x1; x += 10) for (let z = z0 + 5; z < z1; z += 10) l.push([x, z]); return l; };
const square = (x: number) => (x < 0 ? 'west' : 'east');
// a lake over the edge of two squares, 0.55 m higher in the east, between z 0 and 300 with its measured water 20 m
// further out, the land rising from there; west of it one whose two squares agree to 3 cm
const day = (x: number) => Math.min(136.93, Math.max(136.38, 136.38 + (x + 4) / 8 * 0.55));
const ground = (x: number, z: number) => day(x) + Math.max(0, -20 - z, z - 320) * 0.1;
const big = lake(-500, 300, 0, 300);

test("a lake two squares have at two levels lies at the one most of it has, the land by it as measured", () => {
  const split = splitLakes([big], ground, square);
  assert.equal(split.length, 1);
  assert.equal(split[0]!.level, 136.38);
  assert.deepEqual([...split[0]!.squares], [['west', 136.38], ['east', 136.93]]);
  const h = levelLakes(ground, split, square);
  for (const [x, z] of big) assert.equal(h(x, z), 136.38, `${x}, ${z}`);
  for (let x = -20; x <= 20; x++) assert.equal(h(x, 150), 136.38, `the edge of the squares, ${x}`);
  assert.equal(h(200, -15), 136.38, 'water beyond the map\'s shore');
  for (const z of [-30, -45, -200, 400]) assert.equal(h(200, z), ground(200, z), `land at ${z}`);
  // an island keeps its height
  assert.equal(levelLakes((x, z) => (x === 105 && z === 105 ? 138 : ground(x, z)), split, square)(105, 105), 138);
});

test('a lake its squares agree on is left as it is', () => {
  assert.deepEqual(splitLakes([big], (x) => (x < 0 ? 136.35 : 136.38), square), []);
  // nor does a corner of it in another square count, too small to tell
  assert.deepEqual(splitLakes([[...lake(-500, 0, 0, 300), [5, 5]]], ground, square), []);
});
