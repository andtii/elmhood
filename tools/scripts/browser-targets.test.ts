import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pickRuns, segDist, standBy, tileIdAt, wallDist, yawTo, RUN_LENGTH, type TileLike, type XZ } from './browser-targets.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const flat = { step: 10, n: 3, origin: [0, -20] as XZ, heights: Array(9).fill(100) };
const empty = (): TileLike => ({ terrain: [flat], trees: [], props: [], buildings: [] });

test('yawTo: forward (-sin yaw, -cos yaw) points from a to b', () => {
  for (const [a, b] of [[[0, 0], [0, -5]], [[0, 0], [3, 0]], [[1, 1], [-2, 4]]] as [XZ, XZ][]) {
    const y = yawTo(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    assert.ok(Math.abs(-Math.sin(y) - (b[0] - a[0]) / l) < 1e-9 && Math.abs(-Math.cos(y) - (b[1] - a[1]) / l) < 1e-9);
  }
});

test('a lone tree gets a run that ends at it, 3 m long', () => {
  const t = empty();
  t.trees.push([5, -5, 1, 't']);
  const { tree, lamp, wall } = pickRuns(t, [0, 0]);
  assert.ok(tree && !lamp && !wall);
  assert.deepEqual(tree.at, [5, -5]);
  assert.ok(Math.abs(Math.hypot(tree.from[0] - 5, tree.from[1] + 5) - RUN_LENGTH) < 1e-9);
});

test('a run never passes another tree, a prop or a fence', () => {
  const t = empty();
  t.trees.push([5, -5, 1, 't']);
  // block every direction but one with other things
  const blocks: XZ[] = [];
  for (let k = 0; k < 8; k++) if (k !== 5) blocks.push([5 - Math.cos((k * Math.PI) / 4) * 2, -5 - Math.sin((k * Math.PI) / 4) * 2]);
  for (const b of blocks.slice(0, 4)) t.trees.push([b[0], b[1], 1, 'g']);
  for (const b of blocks.slice(4)) t.props.push({ kind: 'bench', p: b });
  const { tree } = pickRuns(t, [0, 0]);
  assert.ok(tree);
  for (const b of blocks) assert.ok(segDist(b, tree.from, tree.at) > 1, `run passes ${b}`);
});

test('a wall run starts outside the building and walks straight at the wall', () => {
  const t = empty();
  t.buildings.push({ id: 'w1', footprint: [[0, 0], [10, 0], [10, -8], [0, -8]] });
  const { wall } = pickRuns(t, [5, 5]);
  assert.ok(wall);
  assert.equal(wall.building, 'w1');
  assert.ok(wallDist(t.buildings[0], wall.from[0], wall.from[1]) > 2.9);
  assert.ok(wallDist(t.buildings[0], wall.at[0], wall.at[1]) < 1e-9);
});

test('the station tile has a tree, a lamp and a wall to walk into', () => {
  const t = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+0_+0/tile.gen.json'), 'utf8')) as TileLike;
  const runs = pickRuns(t, [74, -60]);
  if (process.env.TARGETS_VERBOSE) console.log(JSON.stringify(runs));
  assert.ok(runs.tree && runs.lamp && runs.wall);
});

test('tileIdAt follows the grid: x east, z = -north', () => {
  assert.equal(tileIdAt(74, -60), '+0_+0');
  assert.equal(tileIdAt(-1, -60), '-1_+0');
  assert.equal(tileIdAt(10, 5), '+0_-1');
  assert.equal(tileIdAt(260, -251), '+1_+1');
});

test('standBy finds a clear spot beside something, facing it', () => {
  const t = empty();
  t.buildings.push({ id: 'w1', footprint: [[0, 0], [10, 0], [10, -8], [0, -8]] });
  const s = standBy(t, [12, -4], 1.2);
  assert.ok(s);
  assert.ok(Math.abs(Math.hypot(s.from[0] - 12, s.from[1] + 4) - 1.2) < 1e-9);
  assert.ok(wallDist(t.buildings[0], s.from[0], s.from[1]) > 1.2);
});
