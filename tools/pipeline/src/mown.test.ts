import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fairwaysOf, mownKind, mownList, stripsOf, stripWide } from './mown.ts';
import type { OsmArea } from './osm.ts';

const square = (id: string, tags: Record<string, string>, x: number, w = 100): OsmArea => ({ id, tags, outer: [[x, 0], [x + w, 0], [x + w, 100], [x, 100]], holes: [] });

test('parks, greens and golf courses are mown; a meadow and plain grass are not', () => {
  assert.equal(mownKind({ leisure: 'park' }), 'park');
  assert.equal(mownKind({ landuse: 'recreation_ground' }), 'recreation_ground');
  assert.equal(mownKind({ landuse: 'grass' }), null);
  assert.equal(mownKind({ landuse: 'meadow' }), null);
});
test('the tiles\' own by their number, also a relation\'s part; the outline only of what lies where no tile is, inside the kommun', () => {
  const areas = [square('w1', { leisure: 'park' }, 0), square('r2.1', { leisure: 'garden' }, 200), square('w3', { landuse: 'meadow' }, 300), square('w4', { leisure: 'golf_course' }, 1000), square('w5', { leisure: 'park' }, 9000), square('w6', { leisure: 'park' }, 400)];
  const { ids, beyond } = mownList(areas, new Set(['w1', 'r2', 'w3']), (x) => x < 500, (x) => x < 5000);
  assert.deepEqual(ids, { r2: 'garden', w1: 'park' });
  assert.deepEqual(beyond.map((b) => b.id), ['w4']);
  assert.deepEqual(beyond[0]!.ring.slice(0, 4), [1000, 0, 1100, 0]);
});
test('a fairway is circles from the tee by its bend to the basket', () => {
  const f = fairwaysOf([{ tee: { x: 0, z: 0 }, via: [{ x: 40, z: 0 }], basket: { x: 40, z: 40 } }]);
  assert.deepEqual(f.slice(0, 3), [0, 0, 10]);
  assert.deepEqual(f.slice(-3), [40, 40, 10]);
  assert.equal(f.length / 3, 12);
});
test('an airfield\'s grass strip is mown as wide as it is, a paved one is no grass', () => {
  assert.equal(stripWide({ aeroway: 'runway', surface: 'asphalt' }), 0);
  assert.equal(stripWide({ aeroway: 'taxiway', surface: 'paved' }), 0);
  const way = { id: 'w1', tags: { aeroway: 'runway', surface: 'grass', width: '30' }, nodes: [1, 2], pts: [[0, 0], [0, 600]] as [number, number][], closed: false };
  const [s] = stripsOf([way], () => true);
  assert.deepEqual([Math.min(...s!.ring.filter((_, i) => i % 2 === 0)), Math.max(...s!.ring.filter((_, i) => i % 2 === 0))], [-15, 15]);
  assert.deepEqual(stripsOf([way], () => false), []);
});
