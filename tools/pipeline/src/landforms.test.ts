import { isOutbuilding } from './lm-houses.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANDFORMS, lift, landformLift, landformsIn, withLandforms, type Landform } from './landforms.ts';
import { regroundFar } from './build-far.ts';
import { decodeMid } from '../../../apps/client/src/world/mid/format.ts';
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

/** The built tiles a landform reaches, parsed. */
const town = join(import.meta.dirname, '../../../town');
const tilesOf = (f: Landform) => readdirSync(join(town, 'tiles'))
  .filter((id) => existsSync(join(town, 'tiles', id, 'tile.gen.json')))
  .filter((id) => { const [tx, ty] = id.split('_').map(Number); return landformsIn({ minX: tx! * 250, maxX: (tx! + 1) * 250, minZ: -(ty! + 1) * 250, maxZ: -ty! * 250 }, [f]).length > 0; })
  .map((id) => ({ id, ...JSON.parse(readFileSync(join(town, 'tiles', id, 'tile.gen.json'), 'utf8')) }));

test("Paradisbacken leaves the town's roads and buildings as they are, in every tile it reaches", () => {
  const tiles = tilesOf(hill);
  assert.deepEqual(tiles.map((t) => t.id).sort(), ['-7_+3', '-7_+4', '-8_+3', '-8_+4']);
  let roads = 0;
  for (const tile of tiles) {
    assert.deepEqual(tile.landforms, ['Paradisbacken'], tile.id);
    for (const r of tile.roads) if (r.kind !== 'track' && r.kind !== 'path') {
      roads++;
      // along it, not only at its points: a long straight one could cross the foot between two
      for (let i = 1; i < r.pts.length; i++) for (let k = 0; k <= 20; k++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], x = ax + (bx - ax) * k / 20, z = az + (bz - az) * k / 20;
        assert.equal(landformLift(x, z), 0, `${tile.id}: ${r.kind} at ${x}, ${z}`);
      }
    }
    // (a shed Lantmäteriet has stands right at its foot, on the ground as we made it: no more than half a metre up)
    for (const b of tile.buildings) for (const [x, z] of b.footprint) assert.ok(landformLift(x, z) <= (isOutbuilding(b) ? 0.5 : 0), `${tile.id}: ${b.id}`);
  }
  assert.ok(roads > 0);
});

test('the far block has Paradisbacken too: from afar the hill is as high as in its tiles', () => {
  const far = decodeMid(new Uint8Array(readFileSync(join(town, 'far/f-1_0.bin')))), step = far.size / (far.n - 1);
  let seen = 0;
  for (const tile of tilesOf(hill)) for (const g of tile.terrain) g.heights.forEach((y: number, k: number) => {
    const x = g.origin[0] + (k % g.n) * g.step, z = g.origin[1] + Math.floor(k / g.n) * g.step;
    const i = (x - far.bx * far.size) / step, j = (z + (far.by + 1) * far.size) / step;
    if (!Number.isInteger(i) || !Number.isInteger(j) || landformLift(x, z) < 1) return;
    seen++;
    assert.ok(Math.abs(far.heights[j * far.n + i]! - y) < 1, `${x}, ${z}: ${far.heights[j * far.n + i]} from afar, ${y} in the tile`);
  });
  assert.ok(seen > 20, `${seen}`);
});

test('a far block whose ground is read anew keeps the rest of it, its buildings on the ground', () => {
  const bytes = new Uint8Array(readFileSync(join(town, 'far/f-1_0.bin'))), far = decodeMid(bytes), step = far.size / (far.n - 1);
  const at = (x: number, z: number) => far.heights[((z + (far.by + 1) * far.size) / step) * far.n + (x - far.bx * far.size) / step]!;
  assert.deepEqual(regroundFar(bytes, at), bytes);
  const up = decodeMid(regroundFar(bytes, (x, z) => at(x, z) + 9 + x / 1000));
  assert.ok(up.buildings.length > 100);
  up.buildings.forEach((g, k) => assert.ok(Math.abs(g.base - far.buildings[k]!.base - 9 - g.cx / 1000) < 0.01, `${g.cx}, ${g.cz}`));
  assert.deepEqual({ ...up, heights: 0, buildings: 0 }, { ...far, heights: 0, buildings: 0 });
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
