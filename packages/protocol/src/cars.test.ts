import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeCars, decodeCars, type CarSeg } from './cars.ts';

test('car segments survive the wire', () => {
  const a: CarSeg = { id: 17, t: 1800000001000, lane: 4211, step: 3, s: 31.222, v: 11.111, a: -3, vt: 0, kind: 37 };
  const b: CarSeg = { id: 18, t: 1800000000933, lane: 2, step: 0, s: 0, v: 0, a: 2, vt: 8, kind: 0 };
  const m = encodeCars(1800000001066, [a, b], [5, 6]);
  const back = decodeCars(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(back, [a, b]);
  assert.deepEqual(m.gone, [5, 6]);
  assert.ok(JSON.stringify(m).length < 120, 'about 45 bytes per car');
  assert.deepEqual(decodeCars({ type: 'cars', t: 0, c: [1, 2, 3], gone: [] }), []);
});

test('a town\'s cars say which town, Älmhult\'s say nothing more than before', () => {
  const a: CarSeg = { id: 1, t: 10, lane: 2, step: 0, s: 0, v: 0, a: 0, vt: 0, kind: 0 };
  assert.equal('area' in encodeCars(10, [a], []), false);
  const m = encodeCars(10, [a], [], 'dio');
  assert.equal(m.area, 'dio');
  assert.deepEqual(decodeCars(JSON.parse(JSON.stringify(m))), [a]);
});
