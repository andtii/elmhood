import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { UNSEEN, bikeRun, handMadeIn, hasOwnCollider, pickRuns, standBy, tileIdAt, twoFar, wallDist, yawTo, OFF_ROAD, RUN_LENGTH, type TileLike, type XZ } from './browser-targets.ts';
import { handMadeTiles, ownColliders } from './ownColliders.ts';
import { segDist } from '../../packages/protocol/src/segment.ts';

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
  for (const b of blocks) assert.ok(segDist(...b, tree.from, tree.at) > 1, `run passes ${b}`);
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

test('a building with a collider of its own is not the wall to walk into', () => {
  const t = empty();
  t.buildings.push({ id: 'w1', footprint: [[0, 0], [10, 0], [10, -8], [0, -8]] }, { id: 'w2', footprint: [[0, -30], [10, -30], [10, -38], [0, -38]] });
  t.ownColliders = ['w1'];
  assert.equal(pickRuns(t, [5, 5]).wall!.building, 'w2');
  assert.ok(hasOwnCollider('const a = 1;\nexport function collider(b: Gen) {}') && hasOwnCollider('export const collider = 1;'));
  assert.ok(!hasOwnCollider("import { collider } from './x.ts';\nexport const colliders = 1;"));
});

test('the station tile has a tree, a lamp and a wall to walk into', () => {
  const t = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+0_+0/tile.gen.json'), 'utf8')) as TileLike;
  t.ownColliders = ownColliders(ROOT, '+0_+0');
  // the station house has a terrace of stone on its town side
  assert.ok(t.ownColliders.includes('w50062075'));
  const runs = pickRuns(t, [74, -60]);
  if (process.env.TARGETS_VERBOSE) console.log(JSON.stringify(runs));
  assert.ok(runs.tree && runs.lamp && runs.wall);
  // every run, and where the players stand at its ends, stays off the carriageways: the check runs
  // at full rush hour
  for (const run of [runs.tree, runs.lamp, runs.wall]) {
    for (const r of t.roads ?? []) {
      if (!(r.lanes && r.lanes > 0)) continue;
      for (let i = 1; i < r.pts.length; i++)
        for (const p of [run.from, run.at])
          assert.ok(segDist(...p, r.pts[i - 1], r.pts[i]) >= r.width / 2 + OFF_ROAD, `${run.what}: ${p.map((v) => v.toFixed(1))} is ${segDist(...p, r.pts[i - 1], r.pts[i]).toFixed(1)} m from the middle of a ${r.width} m road`);
    }
  }
});

test('runs keep off roads cars drive on, not off footways', () => {
  const t = empty();
  t.buildings.push({ id: 'w1', footprint: [[0, 0], [10, 0], [10, -8], [0, -8]] });
  // a street along the wall's south side: the run from the south would stand in it
  t.roads = [{ pts: [[-20, 2.5], [30, 2.5]], width: 6, lanes: 2 }];
  const wall = pickRuns(t, [5, 10]).wall!;
  assert.ok(wall.from[1] < 0 || wall.from[0] < 0 || wall.from[0] > 10, `the run starts beside the street, not in it (${wall.from})`);
  // a footway in the same place doesn't matter
  t.roads = [{ pts: [[-20, 2.5], [30, 2.5]], width: 2, lanes: 0 }];
  assert.ok(Math.abs(pickRuns(t, [5, 10]).wall!.from[1] - 3) < 1e-9);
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

test('a stand to ride from has a clear way out, the stand behind', () => {
  const t = empty();
  t.props.push({ kind: 'bicycle_parking', p: [5, -5] });
  t.trees.push([15, -5, 1, 't']);
  const r = bikeRun(t, [0, 0])!;
  assert.ok(r && segDist(15, -5, r.from, r.out) > 1);
  assert.ok(Math.abs(Math.hypot(r.out[0] - r.from[0], r.out[1] - r.from[1]) - 21) < 1e-9);
  assert.ok(Math.abs(Math.hypot(r.from[0] - 5, r.from[1] + 5) - 1.5) < 1e-9);
});
test('the station tile has one', () => {
  assert.ok(bikeRun(JSON.parse(readFileSync(join(ROOT, 'town/tiles/+0_+0/tile.gen.json'), 'utf8')) as TileLike, [74, -60]));
});

test('hand-made houses: the way nearest their middle, none without them or without a way', () => {
  const house = (id: string, x: number) => ({ id, footprint: [[x, 0], [x + 2, 0], [x + 2, 2], [x, 2]] as XZ[] });
  const t = { buildings: [house('a', 0), house('b', 10), house('c', 90)], roads: [{ pts: [[90, 5], [92, 5]] as XZ[], width: 5 }, { pts: [[4, 5], [6, 5]] as XZ[], width: 5 }] };
  assert.deepEqual(handMadeIn('t', t, new Set(['a', 'b'])), { id: 't', houses: 2, at: [5, 5] });
  assert.equal(handMadeIn('t', t, new Set(['gone'])), null);
  assert.equal(handMadeIn('t', { ...t, roads: [] }, new Set(['a'])), null);
});

test('two tiles far from the start and from each other, a single hand-made house last', () => {
  const h = (id: string, x: number, houses = 3) => ({ id, houses, at: [x, 0] as XZ });
  const ids = (l: ReturnType<typeof h>[]) => twoFar(l, [0, 0])?.map((q) => q.id);
  assert.deepEqual(ids([h('far', 3000), h('near', 100), h('b', 1100), h('a', 1000), h('c', 2000)]), ['a', 'c']);
  assert.deepEqual(ids([h('one', 1000, 1), h('b', 1500), h('c', 2500)]), ['b', 'c']);
  assert.deepEqual(ids([h('one', 1000, 1), h('b', 2500)]), ['b', 'one']);
  // the nearest has none far enough from it, two others have
  assert.deepEqual(ids([h('mid', 0), { ...h('a', 0), at: [0, 950] }, { ...h('b', 0), at: [-700, 650] }, { ...h('c', 0), at: [700, 650] }]), ['b', 'c']);
  assert.equal(ids([h('a', 1000), h('b', 1100)]), undefined);
});

test('the town has two such tiles for the check, whichever houses are hand-made today', () => {
  const list = handMadeTiles(ROOT), two = twoFar(list, [0, 0]);
  assert.ok(two);
  // and still without either of them, or both
  for (const gone of [[two[0].id], [two[1].id], two.map((q) => q.id)]) assert.ok(twoFar(list.filter((q) => !gone.includes(q.id)), [0, 0]), `without ${gone}`);
  assert.ok(Math.hypot(two[0].at[0] - two[1].at[0], two[0].at[1] - two[1].at[1]) >= UNSEEN);
});
