// The region's pieces (region.ts) and the far layer's blocks (build-far.ts): pieces on the 5 km
// grid, heights from the terrain, forest, lakes and rivers in the picture, buildings big enough to see.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inBox, regionPieces, type Region } from './region.ts';
import { FAR, FAR_N, buildFar, recolourFar } from './build-far.ts';
import type { OsmArea, OsmData, XZ } from './osm.ts';
import { decodeMid } from '../../../apps/client/src/world/mid/format.ts';

const sq = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const osm = (areas: OsmArea[], ways: OsmData['ways'] = []): OsmData => ({ areas, ways, points: [], nodePos: new Map() });

test('the region is cut in 5 km pieces on the grid, ids like tiles', () => {
  const ps = regionPieces({ minX: -6000, maxX: 4000, minZ: -2000, maxZ: 7000 });
  assert.equal(ps.length, 3 * 2 * 1 + 3 * 1);   // x -10..5 km (3), z -5..10 km (3): 9
  assert.ok(ps.some((p) => p.id === '-2_-2' && p.minX === -10000 && p.maxZ === 10000));
  assert.ok(ps.every((p) => p.maxX - p.minX === 5000 && p.maxZ - p.minZ === 5000));
  // north first
  assert.equal(ps[0]!.py, 0);
});

test('the committed region holds every town it names', () => {
  const r: Region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8'));
  for (const t of r.towns) {
    assert.ok(inBox(r, t.x, t.z), t.name);
    assert.ok(inBox(t, t.x, t.z), `${t.name} in its own box`);
  }
  assert.deepEqual(r.towns.map((t) => t.name), ['Älmhult', 'Diö', 'Liatorp', 'Eneryda', 'Virestad', 'Häradsbäck', 'Delary', 'Hallaryd', 'Göteryd', 'Pjätteryd']);
});

test('a far block: heights from the terrain, forest share, a lake and a road in the picture', () => {
  const p = regionPieces({ minX: 0, maxX: 5000, minZ: -5000, maxZ: 0 })[0]!;
  const data = osm(
    [{ id: 'w1', tags: { landuse: 'forest' }, outer: sq(0, -5000, 2500, 0), holes: [] },
     { id: 'w2', tags: { natural: 'water' }, outer: sq(3000, -2000, 4000, -1000), holes: [] }],
    [{ id: 'w3', tags: { highway: 'secondary' }, nodes: [], pts: [[2500, -4000], [5000, -4000]], closed: false }],
  );
  const b = decodeMid(buildFar(p, data, (x) => 100 + x / 100, null));
  assert.equal(b.size, FAR);
  assert.equal(b.n, FAR_N);
  assert.equal(b.subs, 20);
  assert.equal(b.cells, 0xffffffff);
  assert.ok(Math.abs(b.heights[0]! - 100) < 0.01);
  assert.ok(Math.abs(b.heights[FAR_N - 1]! - 150) < 0.01);
  const cn = FAR_N - 1;
  assert.equal(b.forest[10 * cn + 10], 255, 'in the forest');
  assert.equal(b.forest[10 * cn + 80], 0, 'east of it');
  assert.equal(b.buildings.length, 0, 'no terrain model: no buildings');
  assert.deepEqual(buildFar(p, data, (x) => 100 + x / 100, null), buildFar(p, data, (x) => 100 + x / 100, null));
});

test('the committed blocks have today\'s colours: after a change to MID_PALETTE, node src/build-far.ts --colours', () => {
  const dir = join(import.meta.dirname, '../../../town/far');
  const old = readdirSync(dir).filter((n) => /^f.*\.bin$/.test(n)).filter((n) => { const was = readFileSync(join(dir, n)); return !was.equals(recolourFar(new Uint8Array(was))); });
  assert.deepEqual(old, []);
});
