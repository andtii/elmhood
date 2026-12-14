import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSummary } from './testMatch.ts';

test('a match of each sport comes out the same as on the server (server/tests/table.test.velt)', () => {
    assert.deepEqual([0, 1, 2].map(matchSummary), [[0, 1, 32645740], [0, 4, 29402220], [1, 2, 26616820]]);
});
