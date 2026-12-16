import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bearingOf, buildingAt, cameraDirection, directionOf, frontSide, sideNameEn, sideNameSv, sidesOf, sideSeen, yawOf, type Pt } from './photoview.ts';
import { inRing } from './ring.ts';
import { outsideDist } from './segment.ts';

/** 20 m east-west, 10 m north-south, round (0, 0). North is -z. */
const HOUSE: Pt[] = [[-10, -5], [10, -5], [10, 5], [-10, 5]];
const tile = JSON.parse(readFileSync(new URL('../../../town/tiles/+0_+0/tile.gen.json', import.meta.url), 'utf8')) as { buildings: { id: string; footprint: Pt[] }[] };
const byName = (ring: Pt[], en: string) => sidesOf(ring).find((s) => sideNameEn(s) === `${en} side`)!;
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('a house has four sides with compass names and widths, whichever way its ring runs', () => {
  for (const ring of [HOUSE, HOUSE.toReversed()]) {
    assert.deepEqual(sidesOf(ring).map(sideNameEn).sort(), ['east side', 'north side', 'south side', 'west side']);
    near(byName(ring, 'north').width, 20);
    near(byName(ring, 'east').width, 10);
    near(byName(ring, 'north').nz, -1);
  }
  assert.equal(sideNameSv(byName(HOUSE, 'south')), 'södra sidan');
});

test('a notch in a wall belongs to the side it faces', () => {
  const ell: Pt[] = [[0, 0], [20, 0], [20, 10], [12, 10], [12, 18], [0, 18]];
  const south = byName(ell, 'south');
  assert.equal(sidesOf(ell).length, 4);
  assert.equal(south.walls.length, 2);
  near(south.width, 20);
});

test('every building of the station tile sorts all its walls into at most four sides', () => {
  for (const b of tile.buildings) {
    const sides = sidesOf(b.footprint);
    assert.ok(sides.length >= 2 && sides.length <= 4, b.id);
    const real = b.footprint.filter((p, i) => { const q = b.footprint[(i + 1) % b.footprint.length]!; return Math.hypot(q[0] - p[0], q[1] - p[1]) >= 0.05; }).length;
    assert.equal(sides.reduce((n, s) => n + s.walls.length, 0), real, b.id);
    assert.equal(new Set(sides.map(sideNameEn)).size, sides.length, `${b.id}: two sides with one name`);
  }
});

test('bearings: north is -z, east is +x, and the game yaw turns the other way', () => {
  near(bearingOf(0, -1), 0); near(bearingOf(1, 0), 90); near(bearingOf(-1, 0), 270);
  near(directionOf(90)[0], 1); near(directionOf(180)[1], 1);
  near(yawOf(0), 0); near(yawOf(90), -Math.PI / 2); near(yawOf(270), Math.PI / 2);
  // the same as the game's forward: (-sin yaw, -cos yaw)
  for (const b of [10, 130, 290]) { const [dx, dz] = directionOf(b), y = yawOf(b); near(-Math.sin(y), dx); near(-Math.cos(y), dz); }
});

test('a phone held up points its back camera where it faces', () => {
  const up = cameraDirection(0, 90, 0);       // upright, its back to the north
  near(up.bearing!, 0, 1e-3); near(up.pitch, 0, 1e-3);
  near(cameraDirection(270, 90, 0).bearing!, 90, 1e-3);   // turned a quarter clockwise: east
  near(cameraDirection(0, 110, 0).pitch, 20, 1e-3);       // tipped back: above the horizon
  assert.equal(cameraDirection(0, 0, 0).bearing, null);   // flat on a table: no direction
});

test('the side seen: from where somebody stands, where they aim, or both', () => {
  const seen = (pose: Parameters<typeof sideSeen>[1]) => sideNameEn(sidesOf(HOUSE).find((s) => s.i === sideSeen(HOUSE, pose))!);
  assert.equal(seen({ x: 0, z: 20 }), 'south side');
  assert.equal(seen({ bearing: 0 }), 'south side');                        // looking north
  assert.equal(seen({ x: 9, z: 12, bearing: 20 }), 'south side');          // off to one end
  assert.equal(seen({ x: -18, z: 0, bearing: 95 }), 'west side');
  // a poor fix (inside the house, or on the wrong side of it) loses to the compass
  assert.equal(seen({ x: 0, z: 0, bearing: 180 }), 'north side');
  assert.equal(seen({ x: 3, z: 7, acc: 30, bearing: 180 }), 'north side');
  assert.equal(sideSeen(HOUSE, {}), null);
});

test('the front is the side facing the street', () => {
  assert.equal(frontSide(HOUSE, 2, -14), byName(HOUSE, 'north').i);
});

test('distance and inside', () => {
  assert.equal(outsideDist(HOUSE, 0, 0), 0);
  near(outsideDist(HOUSE, 0, 8), 3);
  assert.ok(inRing(HOUSE, 9, 4) && !inRing(HOUSE, 11, 4));
});

test('the building somebody stands at: the nearest, and rather one in front of them', () => {
  const a = { id: 'a', footprint: HOUSE }, b = { id: 'b', footprint: HOUSE.map(([x, z]): Pt => [x, z + 30]) };
  // 9 m south of a, 11 m north of b
  assert.equal(buildingAt([a, b], 0, 14)?.id, 'a');
  assert.equal(buildingAt([a, b], 0, 14, 180)?.id, 'b');
  assert.equal(buildingAt([a, b], 0, 14, 0)?.id, 'a');
  assert.equal(buildingAt([a, b], 500, 0), null);
});
