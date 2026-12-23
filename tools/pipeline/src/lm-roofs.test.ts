import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { likeliestRoof, measureRoof, shiftOf, withRoof, withoutRoof, type Hit } from './lm-roofs.ts';
import type { GenBuilding } from './buildings.ts';
import type { XZ } from './osm.ts';
import { ROOFS_FILE } from './paths.ts';

const house = (over: Partial<GenBuilding> = {}): GenBuilding => ({
  id: 'w1', kind: 'yes', footprint: [[0, 0], [14, 0], [14, 9], [0, 9]], base: 100.2, ground: 100, height: 3.6, levels: 1, roof: { shape: 'gabled', height: 2.9, ridge: 0 },
  heightSource: 'default', rect: 1, obb: { cx: 7, cz: 4.5, angle: 0, len: 14, wid: 9 }, area: 126, ...over,
});
/** Two points a square metre: the ground at 100 m and `roof` over the outline, `by` beside where it is drawn. */
function flown(roof: (x: number, z: number) => number, by: XZ = [0, 0], inside = (x: number, z: number) => x > 0 && x < 14 && z > 0 && z < 9): Hit[] {
  const out: Hit[] = [];
  for (let x = -12; x < 28; x += 0.7) for (let z = -12; z < 24; z += 0.7) {
    const u = x - by[0], v = z - by[1], on = inside(u, v);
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
test('no roof fits most of the points: the likeliest, when it is nearer than the house without', () => {
  // large dormers on both sides and chimneys: a gable 6 m up, but fewer than half of the points on it
  const rough = (x: number, z: number) => along(x, z) + 2 + ((x * 5.3 + z * 7.7) % 1.8) - 0.9;
  const hits = flown(rough), r = likeliestRoof(house(), hits)!;
  assert.equal(measureRoof(house(), hits), null);
  assert.deepEqual([r.shape, r.about], ['gabled', true]);
  assert.ok(Math.abs(r.top + r.roof - 107.7) < 0.5, JSON.stringify(r));
  // drawn as it is already: nothing is won
  assert.equal(likeliestRoof(withRoof(house(), { ...r, about: undefined }), hits), null);
});
test('the likeliest says nothing under a tree, nor of a few points', () => {
  assert.equal(likeliestRoof(house(), flown((x, z) => 104 + ((x * 7.3 + z * 3.1) % 7))), null);
  assert.equal(likeliestRoof(house(), flown(along).filter((h, i) => h.ground || i % 9 === 0)), null);
});
/** An L that can be cut two ways: 14 x 7.4 along x (the largest), or 7 x 14 along z. */
const ell = (over: Partial<GenBuilding> = {}) => house({ footprint: [[0, 0], [14, 0], [14, 14], [7, 14], [7, 7.4], [0, 7.4]], rect: 0.76, obb: { cx: 7, cz: 7, angle: 0, len: 14, wid: 14 }, area: 150, ...over });
const inEll = (x: number, z: number) => x > 0 && x < 14 && z > 0 && z < 14 && (x > 7 || z < 7.4);
/** The higher of two gable roofs: one with its ridge along z over x 7..14, one along x over z 0..7.4. */
const two = (highZ: number, highX: number) => (x: number, z: number) => Math.max(x > 7 ? highZ - 0.7 * Math.abs(x - 10.5) : 0, z < 7.4 ? highX - 0.7 * Math.abs(z - 3.7) : 0);
test('an L: the main roof lies over the part the points say, the largest unless another is clearly better', () => {
  const r = measureRoof(ell(), flown(two(107, 105), [0, 0], inEll))!;
  assert.deepEqual([r.main, r.across], [[10.5, 7], true]);
  assert.ok(Math.abs(r.top + r.roof - 107) < 0.4, JSON.stringify(r));
  const x = measureRoof(ell(), flown(two(105, 107), [0, 0], inEll))!;
  assert.deepEqual([x.main, x.across], [undefined, undefined]);
  assert.equal(measureRoof(ell(), flown(two(106, 106), [0, 0], inEll))!.main, undefined); // as good both ways: as it was
  assert.equal(measureRoof(ell(), flown(two(107, 105), [0, 0], inEll), [0, 0], true)!.main, undefined); // made by hand: as it was
  // the part along x is uneven and black, so few points come back; the other fits its own low gable well
  const beside = (high: number, low: number, k: number) => measureRoof(ell(), flown((x, z) => (z < 7.4 ? high - 0.6 * Math.abs(z - 3.7) + 0.4 * Math.sin(x * 2) : low - k * Math.abs(x - 10.5)), [0, 0], inEll)
    .filter((h, i) => h.ground || h.z > 7.4 || i % (h.x < 7 ? 2 : 4) === 0));
  assert.equal(beside(108, 104.5, 0.4)?.main, undefined); // over the ridge of the low one stands the house
  assert.equal(beside(104.2, 104, 0.5)?.main, undefined); // the floor is higher than it can be drawn on: all the house's points lie off its roofs
  assert.deepEqual(withRoof(ell(), r).roof.main, [10.5, 7]);
});
test('an L that says nothing of its largest part: the other counts when most of the whole house lies on its roofs', () => {
  // (the wing is black and gives no points back; or it is of many small roofs, and gives more than the part with a gable)
  const wing = (keep: number, main: number, y: (x: number, z: number) => number) => measureRoof(ell(), flown((x, z) => (x < 7 ? y(x, z) : two(107, 0)(x, z)), [0, 0], inEll).filter((h, i) => h.ground || i % (h.x > 7 ? main : keep) === 0));
  assert.deepEqual(wing(1000, 1, () => 103)?.main, [10.5, 7]);
  assert.equal(wing(1, 3, (x, z) => 102.2 + ((x * 7.3 + z * 3.1) % 4)), null);
});
test('a roof taken off again leaves the building it was put on', () => {
  for (const b of [house(), ell(), house({ levels: 3, heightSource: 'levels' })]) for (const r of [{ id: 'w1', top: 105.6, roof: 3, shape: 'gabled' as const }, { id: 'w1', top: 103.6, roof: 2, shape: 'gabled' as const, across: true as const }]) {
    const on = withRoof(b, r), off = withoutRoof(on, r);
    assert.deepEqual(off.obb, b.obb);
    assert.deepEqual(withRoof(off, r), on);
  }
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
test('what is committed of the laser data: seven fields a roof, no more', () => {
  const { roofs } = JSON.parse(readFileSync(ROOFS_FILE, 'utf8')) as { roofs: Record<string, unknown>[] };
  assert.ok(roofs.length > 2000);
  for (const r of roofs) assert.ok(Object.keys(r).every((k) => ['id', 'top', 'roof', 'shape', 'across', 'main', 'about'].includes(k)) && /^([wr]\d+|lm-?\d+_-?\d+)/.test(String(r.id)), JSON.stringify(r));
});
