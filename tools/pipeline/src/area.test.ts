// Which part of the world a run builds (area.ts): Älmhult exactly as before, a town apart from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { areaArg, areaKey, resolveArea, townTiles, loadRegion } from './area.ts';
import { ADDRESSES_FILE, RAW, ROADS_FILE, TOWN } from './paths.ts';
import { loadGrid } from './proj.ts';

const grid = loadGrid(), region = loadRegion();

test('without --area a run is Älmhult\'s, with every path and the grid as they always were', () => {
  const a = resolveArea(undefined, grid, region);
  assert.equal(a.key, '');
  assert.equal(a.grid, grid);
  assert.equal(a.raw, RAW);
  assert.equal(a.roadsFile, ROADS_FILE);
  assert.equal(a.addressesFile, ADDRESSES_FILE);
  assert.equal(a.railFile, join(TOWN, 'rail.gen.json'));
  assert.deepEqual(resolveArea('Älmhult', grid, region), a);
});

test('a town has its own raw data and whole-town files, and its own tiles', () => {
  const d = resolveArea('Diö', grid, region);
  assert.equal(d.key, 'dio');
  assert.equal(d.raw, join(RAW, 'areas', 'dio'));
  assert.equal(d.roadsFile, join(TOWN, 'areas', 'dio', 'roads.gen.json'));
  assert.equal(d.grid.origin, grid.origin, 'the same frame as the town');
  assert.equal(resolveArea('dio', grid, region).key, 'dio');
  assert.throws(() => resolveArea('Växjö', grid, region));
});

test('no town\'s tiles overlap Älmhult\'s or another town\'s', () => {
  const boxes = [grid.area, ...region.towns.filter((t) => areaKey(t.name) !== areaKey(grid.name)).map((t) => townTiles(t, grid.tileSize))];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i]!, b = boxes[j]!;
    const apart = a.txMax < b.txMin || b.txMax < a.txMin || a.tyMax < b.tyMin || b.tyMax < a.tyMin;
    assert.ok(apart, `${JSON.stringify(a)} and ${JSON.stringify(b)}`);
  }
});

test('--area is taken off the command line', () => {
  assert.deepEqual(areaArg(['--area', 'Diö', '+15_+33']), { name: 'Diö', rest: ['+15_+33'] });
  assert.deepEqual(areaArg(['+0_+0']), { name: undefined, rest: ['+0_+0'] });
  assert.equal(areaKey('Lönsboda'), 'lonsboda');
});
