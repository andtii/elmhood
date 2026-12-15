import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrapAngle } from './angle.ts';
import { r2 } from './num.ts';

// what each copy did before they were one, to the last bit
const R2 = (v: number) => Math.round(v * 100) / 100;
const WRAP = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test('the same numbers as the copies gave', () => {
    for (const v of [0, -0, 0.005, -0.005, 1.005, 2.675, -1.115, 1e9 + 0.125, NaN, Infinity]) assert.ok(Object.is(r2(v), R2(v)), String(v));
    for (let a = -20; a <= 20; a += 0.0371) assert.ok(Object.is(wrapAngle(a), WRAP(a)), String(a));
    for (const a of [Math.PI, -Math.PI, 3 * Math.PI, -0, NaN]) assert.ok(Object.is(wrapAngle(a), WRAP(a)), String(a));
});

test('to the centimetre, and the short way round', () => {
    assert.equal(r2(12.3456), 12.35);
    assert.ok(Math.abs(wrapAngle(1.5 * Math.PI) + Math.PI / 2) < 1e-12);
});
