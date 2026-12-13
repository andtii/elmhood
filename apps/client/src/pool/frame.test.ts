import { assert, test } from 'vitest';
import { POOL_R } from '@elmhood/protocol';
import { aimAt, padSpin, pullPower, toTable, toWorld, turn, yawOf } from './frame.ts';

const t = { x: 100, y: 0, z: -50, yaw: 0.7, length: 2.2, width: 1.25 };
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test('table and world: there and back, and the long axis along (sin yaw, cos yaw)', () => {
    const [wx, wz] = toWorld(t, 0.3, -0.8);
    const [x, y] = toTable(t, wx, wz);
    near(x, 0.3); near(y, -0.8);
    const [fx, fz] = toWorld(t, 0, 1);
    near(fx - t.x, Math.sin(t.yaw)); near(fz - t.z, Math.cos(t.yaw));
});

test('the yaw that looks along a direction on the table', () => {
    // three.js looks along -z at yaw 0: a direction (sin yaw', cos yaw') in the world is looked along at yaw' + π
    const flat = { ...t, yaw: 0 };
    near(yawOf(flat, 0, -1), 0);
    near(Math.abs(yawOf(flat, 0, 1)), Math.PI);
});

test('the aim meets the first ball in the way, its ghost ball touching it', () => {
    const balls = [{ n: 0, x: 0, y: -0.5 }, { n: 3, x: 0.01, y: 0.2 }, { n: 5, x: 0, y: 0.6 }];
    const a = aimAt(balls, 0, -0.5, 0, 1);
    assert.equal(a.hit, 3);
    near(Math.hypot(a.gx - 0.01, a.gy - 0.2), 2 * POOL_R, 1e-9);
    assert.ok(a.oy > 0.98, 'a near full ball goes straight on');
});

test('a cut: the object ball along the line of centres, the cue ball off at right angles', () => {
    const a = aimAt([{ n: 1, x: POOL_R, y: 0 }], 0, -0.5, 0, 1);
    assert.equal(a.hit, 1);
    near(a.ox * a.tx + a.oy * a.ty, 0, 1e-9);
    assert.ok(a.ox > 0 && a.tx < 0, 'they part to either side');
});

test('with nothing in the way the line ends at the cushion', () => {
    const a = aimAt([{ n: 1, x: 0.3, y: 0.5 }], 0, 0, 1, 0);
    assert.equal(a.hit, -1);
    near(a.gx, 0.495 - POOL_R); near(a.gy, 0);
});

test('turning, the pull and the spin pad', () => {
    const [x, y] = turn(1, 0, Math.PI / 2);
    near(x, 0); near(y, 1);
    assert.equal(pullPower(50, 200), 0.25);
    assert.equal(pullPower(400, 200), 1);
    assert.equal(pullPower(-5, 200), 0);
    assert.deepEqual(padSpin(0, -30, 30), [0, 1]);
    const [s, f] = padSpin(60, 60, 30);
    assert.ok(Math.hypot(s, f) <= 1.0001);
});
