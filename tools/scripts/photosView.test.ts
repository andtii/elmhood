import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Photo } from '../../packages/protocol/src/photos.ts';
import { sideNameEn, sidesOf, type Pt } from '../../packages/protocol/src/photoview.ts';
import { heightFov, momentOf, parsePose, viewOf } from './photosView.ts';

// 10 m wide (x 0..10), 6 m deep (z 0..6; south is z = 6)
const house = { footprint: [[0, 0], [10, 0], [10, 6], [0, 6]] as Pt[], height: 5, roof: { height: 2 } };
const south = sidesOf(house.footprint).find((s) => sideNameEn(s) === 'south side')!.i;
const photo = (o: Partial<Photo> = {}): Photo => ({ id: 'a', job: 1, by: 'x', bytes: 1, at: 0, w: 3000, h: 2000, side: null, src: 'camera', ...o });
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('a picture upright sees its long side upwards, one lying down along', () => {
  near(heightFov(2000, 3000), 65);
  near(heightFov(3000, 3000), 65);
  const lying = heightFov(3000, 2000);
  assert.ok(lying > 44 && lying < 48, String(lying));
});

test('with a place and a direction: there, that way', () => {
  const v = viewOf(photo({ x: 5, z: 16, bearing: 0, pitch: 10, side: south }), house)!;
  assert.deepEqual([v.x, v.z, v.from], [5, 16, 'the phone']);
  near(v.yaw, 0);
  near(v.pitch, (10 * Math.PI) / 180);
  // east is a right turn: yaw grows to the left
  near(viewOf(photo({ x: 5, z: 16, bearing: 90 }), house)!.yaw, -Math.PI / 2);
});

test('with a place but no compass: towards the side it shows', () => {
  const v = viewOf(photo({ x: 5, z: 16, side: south }), house)!;
  near(v.yaw, 0);
  assert.ok(v.pitch > 0 && v.pitch < 0.3, String(v.pitch));
});

test('with a side and no place, or one inside the house: in front of it, all of it in view', () => {
  for (const p of [photo({ side: south, src: 'file' }), photo({ side: south, x: 5, z: 3, bearing: 200 })]) {
    const v = viewOf(p, house)!;
    assert.equal(v.from, 'guessed');
    near(v.x, 5);
    assert.ok(v.z > 11 && v.z < 46, String(v.z));
    near(v.yaw, 0);
    const halfWidth = (v.z - 6) * Math.tan((v.fov * Math.PI) / 360) * 1.5;
    assert.ok(halfWidth > 5, `sees ${halfWidth} m either way`);
  }
});

test('with neither: nothing', () => {
  assert.equal(viewOf(photo(), house), null);
  assert.equal(viewOf(photo({ x: 1, z: 20 }), null), null);
  assert.ok(viewOf(photo({ x: 1, z: 20, bearing: 10 }), null));
});

test('--pose', () => {
  assert.deepEqual(parsePose('1.5, -20,90'), { x: 1.5, z: -20, bearing: 90 });
  assert.deepEqual(parsePose('1,2,3,4'), { x: 1, z: 2, bearing: 3, pitch: 4 });
  for (const bad of ['', '1,2', '1,2,x', '1,,3', '1,2,3,4,5']) assert.equal(parsePose(bad), null, bad);
  const v = viewOf(photo(), null, { pose: { x: 1, z: 2, bearing: 180 } })!;
  assert.equal(v.from, 'given');
  near(Math.abs(v.yaw), Math.PI);
});

test('the moment in Swedish time, but in daylight', () => {
  assert.deepEqual(momentOf(Date.UTC(2026, 11, 11, 10, 22)), { date: '2026-12-11', time: '11:22' });
  assert.deepEqual(momentOf(Date.UTC(2026, 11, 11, 14, 22)), { date: '2026-12-11', time: '13:00' });
  assert.deepEqual(momentOf(Date.UTC(2026, 5, 30, 12, 30)), { date: '2026-06-30', time: '14:30' });
  assert.deepEqual(momentOf(Date.UTC(2026, 5, 30, 22, 30)), { date: '2026-07-01', time: '08:00' });
});
