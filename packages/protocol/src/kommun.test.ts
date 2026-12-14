import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inKommun, outsideBy } from './kommun.ts';

// a square of 1000 m with a hole of 200 m in its middle
const k = { rings: [[0, 0, 1000, 0, 1000, 1000, 0, 1000], [400, 400, 600, 400, 600, 600, 400, 600]] };

test('inside is inside the ring and not in a hole', () => {
    assert.ok(inKommun(k, 100, 100));
    assert.ok(!inKommun(k, 500, 500));
    assert.ok(!inKommun(k, -1, 500));
});

test('how far outside: 0 inside, else the metres to the nearest border, past a side, a corner and in a hole', () => {
    assert.equal(outsideBy(k, 100, 100), 0);
    assert.equal(outsideBy(k, -30, 500), 30);
    assert.equal(outsideBy(k, 1300, 1400), 500);
    assert.equal(outsideBy(k, 480, 500), 80);
});
