import { test } from 'node:test';
import assert from 'node:assert/strict';
import { borderRings } from './kommun.ts';

const toWorld = (lon: number, lat: number): [number, number] => [lon * 1000, 0 - lat * 1000];
const way = (role: string, ...pts: [number, number][]) => ({ type: 'way', role, geometry: pts.map(([lon, lat]) => ({ lon, lat })) });

test('ways in any order and direction become closed rings, simplified', () => {
  const rings = borderRings([
    way('outer', [0, 0], [1, 0.001], [2, 0]),
    way('outer', [0, 0], [0, 2]),
    way('outer', [2, 0], [2, 2], [0, 2]),
    way('inner', [0.5, 0.5], [1, 0.5], [1, 1], [0.5, 0.5]),
  ], toWorld, 12);
  assert.deepEqual(rings, [[0, 0, 2000, 0, 2000, -2000, 0, -2000], [500, -500, 1000, -500, 1000, -1000]]);
});

test('a border with a gap is an error, not a line across the land', () => {
  assert.throws(() => borderRings([way('outer', [0, 0], [1, 0]), way('outer', [1, 1], [0, 0])], toWorld, 12), /open/);
});
