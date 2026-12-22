import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { measureRoof, shiftOf, withRoof, type Hit } from './lm-roofs.ts';
import type { GenBuilding } from './buildings.ts';
import type { XZ } from './osm.ts';
import { ROOFS_FILE } from './paths.ts';

const house = (over: Partial<GenBuilding> = {}): GenBuilding => ({
  id: 'w1', kind: 'yes', footprint: [[0, 0], [14, 0], [14, 9], [0, 9]], base: 100.2, ground: 100, height: 3.6, levels: 1, roof: { shape: 'gabled', height: 2.9, ridge: 0 },
  heightSource: 'default', rect: 1, obb: { cx: 7, cz: 4.5, angle: 0, len: 14, wid: 9 }, area: 126, ...over,
});
/** Two points a square metre: the ground at 100 m and `roof` over the outline, `by` beside where it is drawn. */
function flown(roof: (x: number, z: number) => number, by: XZ = [0, 0]): Hit[] {
  const out: Hit[] = [];
  for (let x = -12; x < 28; x += 0.7) for (let z = -12; z < 24; z += 0.7) {
    const u = x - by[0], v = z - by[1], on = u > 0 && u < 14 && v > 0 && v < 9;
    out.push({ x, z, y: on ? roof(u, v) : 100, ground: !on });
  }
  return out;
}
/** Walls of 3.4 m, a gable roof 2.4 m over them, the ridge along x or along z. */
const along = (_: number, z: number) => 103.4 + 2.4 * (1 - Math.abs(z - 4.5) / 4.5), across = (x: number) => 103.4 + 4 * (1 - Math.abs(x - 7) / 7);

test('a gabled roof: the walls, the ridge and which way it runs', () => {
  const r = measureRoof(house(), flown(along))!;
  assert.equal(r.shape, 'gabled');
  assert.equal(r.across, undefined);
  assert.ok(Math.abs(r.top - 103.5) < 0.25 && Math.abs(r.roof - 2.2) < 0.25, JSON.stringify(r));
  assert.equal(measureRoof(house(), flown(across))!.across, true);
});
test('a flat and a hipped roof', () => {
  const f = measureRoof(house(), flown(() => 103))!;
  assert.deepEqual([f.shape, f.top, f.roof], ['flat', 103, 0]);
  assert.equal(measureRoof(house(), flown((x, z) => 103 + 0.6 * Math.min(z, 9 - z, x, 14 - x)))!.shape, 'hipped');
});
test('an outline drawn beside its roof is found', () => {
  const hits = flown(along, [1, -2.5]), s = shiftOf(house(), hits)!;
  assert.ok(Math.hypot(s[0] - 1, s[1] + 2.5) <= 0.75, String(s));
  assert.ok(Math.abs(measureRoof(house(), hits, s)!.roof - 2.2) < 0.3);
});
test('a tree over the house, or hardly a point, says nothing', () => {
  assert.equal(measureRoof(house(), flown((x, z) => 104 + ((x * 7.3 + z * 3.1) % 5))), null);
  assert.equal(measureRoof(house(), flown(along).filter((h, i) => h.ground || i % 9 === 0)), null);
});
test('put on a building: the height over its floor, the ridge along u, a tagged height kept', () => {
  const b = withRoof(house(), { id: 'w1', top: 105.6, roof: 3, shape: 'gabled', across: true });
  assert.deepEqual([b.height, b.levels, b.heightSource, b.obb.len, b.obb.angle], [5.4, 2, 'laser', 9, 1.5708]);
  assert.equal(withRoof(b, { id: 'w1', top: 99, roof: 1, shape: 'gabled' }), b); // once is enough
  const low = withRoof(house({ base: 100.8 }), { id: 'w1', top: 102.9, roof: 2, shape: 'gabled' }); // dug into its slope: the floor stays
  assert.deepEqual([low.base, low.height], [100.8, 2.6]);
  const tagged = house({ heightSource: 'osm' });
  assert.equal(withRoof(tagged, { id: 'w1', top: 109, roof: 3, shape: 'gabled' }), tagged);
});
test('what is committed of the laser data: five fields a roof, no more', () => {
  const { roofs } = JSON.parse(readFileSync(ROOFS_FILE, 'utf8')) as { roofs: Record<string, unknown>[] };
  assert.ok(roofs.length > 2000);
  for (const r of roofs) assert.ok(Object.keys(r).every((k) => ['id', 'top', 'roof', 'shape', 'across'].includes(k)) && /^([wr]\d+|lm-?\d+_-?\d+)/.test(String(r.id)), JSON.stringify(r));
});
