import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeDist, inCarriageway, lineDist, nearestOnSeg, outsideDist, segDist, segMeet, segsCross, segSegDist } from './segment.ts';

test('a stretch: beside it, past its ends, and one without length', () => {
    assert.equal(segDist(5, 5, [0, 0], [10, 0]), 5);
    assert.equal(segDist(-3, 4, [0, 0], [10, 0]), 5);
    assert.equal(segDist(13, -4, [0, 0], [10, 0]), 5);
    assert.equal(segDist(3, 4, [0, 0], [0, 0]), 5);
    assert.deepEqual(nearestOnSeg(5, 5, [0, 0], [10, 0]), { q: [5, 0], t: 0.5, d: 5 });
    assert.deepEqual(nearestOnSeg(3, 4, [0, 0], [0, 0]), { q: [0, 0], t: 0, d: 5 });
});
test('a line: its nearest stretch; one point; none', () => {
    assert.equal(lineDist([[0, 0], [10, 0], [10, 10]], 11, 5), 1);
    assert.equal(lineDist([[0, 0]], 3, 4), 5);
    assert.equal(lineDist([], 3, 4), Infinity);
});
test('a ring: closed, from inside and outside', () => {
    const r: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    assert.equal(edgeDist(r, 1, 5), 1);           // the side from the last point back to the first
    assert.equal(edgeDist(r, -2, 5), 2);
    assert.equal(outsideDist(r, 1, 5), 0);
    assert.equal(outsideDist(r, -2, 5), 2);
});
test('two stretches: crossing, apart, end to end', () => {
    assert.ok(segsCross([0, 0], [10, 10], [0, 10], [10, 0]));
    assert.equal(segSegDist([0, 0], [10, 10], [0, 10], [10, 0]), 0);
    assert.equal(segSegDist([0, 0], [10, 0], [0, 3], [10, 3]), 3);
    assert.equal(segSegDist([0, 0], [10, 0], [10, 0], [20, 5]), 0);
});

test('a carriageway is as wide as its road, and ends squarely', () => {
    const road = { width: 6, pts: [[0, 0], [10, 0], [10, 10]] as [number, number][] };
    assert.ok(inCarriageway(road, 5, 2.9) && inCarriageway(road, 12, -1) && inCarriageway(road, 0, -2));   // round its bend too
    assert.ok(!inCarriageway(road, 5, 3.1) && !inCarriageway(road, -0.5, 0) && !inCarriageway(road, 10, 10.5));
});

test('where two stretches cross', () => {
    assert.deepEqual(segMeet([0, 0], [10, 10], [0, 10], [10, 0]), [5, 5]);
    assert.equal(segMeet([0, 0], [4, 4], [0, 10], [10, 0]), null);
    assert.equal(segMeet([0, 0], [10, 0], [0, 1], [10, 1]), null);
});
