import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segMeet } from './segMeet.ts';

test('where two stretches cross', () => {
    assert.deepEqual(segMeet([0, 0], [10, 10], [0, 10], [10, 0]), [5, 5]);
    assert.equal(segMeet([0, 0], [4, 4], [0, 10], [10, 0]), null);
    assert.equal(segMeet([0, 0], [10, 0], [0, 1], [10, 1]), null);
});
