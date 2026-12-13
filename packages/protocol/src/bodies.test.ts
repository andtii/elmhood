import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quantize, newerSeq, nextSeq, bodyProblem, moveProblem, bodiesMsg, claimMsg, releaseMsg, MAX_SPEED, type Body } from './bodies.ts';

const body = (o: Partial<Body> = {}): Body => ({
  id: 8454144, seq: 1, x: 104.2783, y: 143.4767, z: -68.48, qx: 0, qy: 0, qz: 0, qw: 1,
  vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0, ...o,
});

test('messages are flat: every field of a body is a number', () => {
  const m = bodiesMsg([body()]);
  assert.equal(m.type, 'bodies');
  for (const v of Object.values(m.list[0])) assert.equal(typeof v, 'number');
  assert.deepEqual(claimMsg(5), { type: 'claim', id: 5 });
  assert.equal(releaseMsg([body({ sleep: 1 })]).list[0].sleep, 1);
});

test('quantize rounds to the wire resolution and normalises the rotation', () => {
  const q = quantize(body({ x: 1.23456, vx: 0.123456, wx: 1.23456, qx: 0, qy: 0, qz: 0, qw: -2 }));
  assert.equal(q.x, 1.235);
  assert.equal(q.vx, 0.12);
  assert.equal(q.wx, 1.23);
  assert.equal(q.qw, 1);         // normalised, and w >= 0 (q and -q are one rotation)
  const s = Math.SQRT1_2;
  const r = quantize(body({ qx: s, qy: 0, qz: 0, qw: s }));
  assert.ok(Math.abs(Math.hypot(r.qx, r.qy, r.qz, r.qw) - 1) < 1e-3);
  assert.equal(quantize(body({ sleep: 7 })).sleep, 1);
});

test('sequence numbers compare across the 32-bit wrap', () => {
  assert.ok(newerSeq(2, 1));
  assert.ok(!newerSeq(1, 1));
  assert.ok(!newerSeq(1, 2));
  assert.ok(newerSeq(3, 4294967290));     // wrapped
  assert.ok(!newerSeq(4294967290, 3));
  assert.equal(nextSeq(4294967295), 0);
  assert.equal(nextSeq(7), 8);
});

test('bodyProblem rejects bad ids, numbers, places, speeds and rotations', () => {
  assert.equal(bodyProblem(body()), '');
  assert.equal(bodyProblem(body({ id: -1 })), 'bad body id');
  assert.equal(bodyProblem(body({ id: 1 << 24 })), 'bad body id');
  assert.equal(bodyProblem(body({ seq: 1.5 })), 'bad seq');
  assert.equal(bodyProblem(body({ x: NaN })), 'bad numbers');
  assert.equal(bodyProblem(body({ x: 1e12 })), 'bad numbers');
  assert.equal(bodyProblem(body({ z: -20000 })), 'outside the world');
  assert.equal(bodyProblem(body({ vx: MAX_SPEED + 1 })), 'too fast');
  assert.equal(bodyProblem(body({ wy: 60 })), 'spinning too fast');
  assert.equal(bodyProblem(body({ qw: 0.5 })), 'not a rotation');
  assert.equal(bodyProblem(body({ sleep: 2 })), 'bad sleep flag');
});

test('moveProblem allows MAX_SPEED plus slack, not teleports', () => {
  assert.equal(moveProblem(body(), body({ x: 104.2783 + 5 }), 100), '');   // 4 m + 2 m slack in 0.1 s
  assert.equal(moveProblem(body(), body({ x: 104.2783 + 50 }), 100), 'moved too far');
  assert.equal(moveProblem(body(), body({ x: 104.2783 + 41 }), 1000), '');
});
