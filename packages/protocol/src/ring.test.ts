import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inRing } from './ring.ts';

// an L: 10 × 10 without its corner beyond (4, 4)
const L: [number, number][] = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];

test('in the L, in the corner it lacks, and beside it', () => {
    assert.ok(inRing(L, 2, 8) && inRing(L, 8, 2) && inRing(L, 1, 1));
    assert.ok(!inRing(L, 7, 7) && !inRing(L, -1, 5) && !inRing(L, 11, 2) && !inRing(L, 5, -1));
});

test('whichever way round it goes, and at the height of a corner', () => {
    const back = [...L].reverse();
    for (const [x, z] of [[2, 4], [8, 4.001], [2, 8], [7, 7], [-1, 4], [11, 4]] as const) assert.equal(inRing(back, x, z), inRing(L, x, z));
    assert.ok(inRing(L, 2, 4) && !inRing(L, -1, 4) && !inRing(L, 11, 4));
});

test('a ring of nothing has nothing in it', () => { assert.ok(!inRing([], 0, 0) && !inRing([[1, 1]], 1, 1)); });
