import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressLimiter } from './addressLimiter.ts';

test('so many an hour, each address for itself, and more once the hour has gone', () => {
    const l = new AddressLimiter({ perHour: 3 });
    for (const t of [0, 1, 2]) assert.ok(l.take('a', t));
    assert.ok(!l.take('a', 3));
    assert.ok(l.take('b', 3));
    assert.ok(!l.take('a', 3_599_999));
    assert.ok(l.take('a', 3_600_000));
});

test('so many a minute, where it is set', () => {
    const l = new AddressLimiter({ perHour: 100, perMinute: 2 });
    assert.ok(l.take('a', 0) && l.take('a', 10));
    assert.ok(!l.take('a', 59_999));
    assert.ok(l.take('a', 60_000));
    assert.ok(!l.take('a', 60_001));
});

test('so long between two, where it is set; one refused does not count', () => {
    const l = new AddressLimiter({ perHour: 100, minGapMs: 1000 });
    assert.ok(l.take('a', 0));
    assert.ok(!l.take('a', 999));
    assert.ok(l.take('a', 1000));
});
