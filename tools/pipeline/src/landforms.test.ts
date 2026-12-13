import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANDFORMS, lift, landformLift, landformsIn, withLandforms } from './landforms.ts';
import { applyLandforms } from './apply-landforms.ts';
import { writeLines } from './lines.ts';

const hill = LANDFORMS.find((f) => f.name === 'Paradisbacken')!;

test('a landform is its full height at the top and nothing at and beyond its foot', () => {
  assert.equal(lift(hill, hill.x, hill.z), hill.h);
  assert.equal(lift(hill, hill.x + hill.r, hill.z), 0);
  assert.equal(lift(hill, hill.x, hill.z - hill.r - 10), 0);
  assert.ok(Math.abs(lift(hill, hill.x + hill.r / 2, hill.z) - hill.h / 2) < 1e-9);
});

test('Paradisbacken is tall, and a bicycle can still ride it (under 18°)', () => {
  assert.ok(hill.h >= 25);
  let steepest = 0;
  for (let d = 0; d < hill.r; d += 0.5) steepest = Math.max(steepest, (lift(hill, hill.x + d, hill.z) - lift(hill, hill.x + d + 0.5, hill.z)) / 0.5);
  assert.ok(Math.atan(steepest) * 180 / Math.PI < 18, `steepest ${steepest}`);
});

test("Paradisbacken leaves Norra Ringvägen and the town's buildings as they are", () => {
  const tile = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/tiles/-7_+3/tile.gen.json'), 'utf8'));
  for (const r of tile.roads) if (r.kind !== 'track' && r.kind !== 'path')
    for (const [x, z] of r.pts) assert.equal(landformLift(x, z), 0, `${r.edge} at ${x}, ${z}`);
  for (const b of tile.buildings) for (const [x, z] of b.footprint) assert.equal(landformLift(x, z), 0, b.id);
});

test('landformsIn finds the tiles a landform reaches', () => {
  assert.deepEqual(landformsIn({ minX: -1750, maxX: -1500, minZ: -1000, maxZ: -750 }).map((f) => f.name), ['Paradisbacken']);
  assert.deepEqual(landformsIn({ minX: 0, maxX: 250, minZ: -250, maxZ: 0 }), []);
});

test('withLandforms raises the terrain model by the lift', () => {
  const dem = withLandforms({ source: 't', height: () => 150 });
  assert.equal(dem.height(hill.x, hill.z), 150 + hill.h);
  assert.equal(dem.height(0, 0), 150);
  assert.equal(dem.source, 't');
});

test('applying the landforms to a tile once is the same as applying them twice', () => {
  const n = 3, step = 5;
  const text = writeLines(
    { generated: 'x', id: 't', bounds: { minX: hill.x - 5, maxX: hill.x + 5, minZ: hill.z - 5, maxZ: hill.z + 5 }, osm: 'o', dem: 'd' },
    { terrain: [{ step, n, origin: [hill.x - 5, hill.z - 5], heights: Array(n * n).fill(150) }], areas: [] },
  );
  const once = applyLandforms(text);
  assert.notEqual(once, text);
  assert.equal(applyLandforms(once), once);
  const t = JSON.parse(once);
  assert.deepEqual(t.landforms, ['Paradisbacken']);
  assert.deepEqual(Object.keys(t).slice(0, 7), ['generated', 'id', 'bounds', 'osm', 'dem', 'landforms', 'terrain']);
  assert.equal(t.terrain[0].heights[4], 150 + hill.h);
  // a tile the landforms don't reach is left byte for byte
  const farTile = writeLines({ generated: 'x', bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, dem: 'd' }, { terrain: [] });
  assert.equal(applyLandforms(farTile), farTile);
});
