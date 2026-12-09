import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hudProblems, type Box } from './hud-overlap.ts';

const box = (name: string, x: number, y: number, w: number, h: number): Box => ({ name, x, y, w, h });

test('pieces side by side, inside the window: nothing to say', () => {
    assert.deepEqual(hudProblems([box('a', 10, 10, 100, 40), box('b', 120, 10, 100, 40), box('c', 10, 300, 60, 60)], 400, 400), []);
});

test('two pieces that overlap are named, with how much', () => {
    const p = hudProblems([box('.voice', 10, 52, 350, 40), box('.map-hint', 150, 58, 70, 28)], 390, 844);
    assert.equal(p.length, 1);
    assert.match(p[0], /\.voice .* overlaps \.map-hint .* by 70×28 px/);
});

test('touching within the tolerance is fine; a pixel more is not', () => {
    assert.deepEqual(hudProblems([box('a', 0, 0, 100, 40), box('b', 98, 0, 100, 40)], 400, 400), []);
    assert.equal(hudProblems([box('a', 0, 0, 100, 40), box('b', 97, 0, 100, 40)], 400, 400).length, 1);
});

test('a piece past an edge of the window is reported with the edge', () => {
    const p = hudProblems([box('.help', -120, 800, 1300, 36), box('.tbtns', 300, -12, 120, 72)], 1024, 820);
    assert.equal(p.length, 2);
    assert.match(p[0], /\.help .* 120 px past the left edge and 156 px past the right edge and 16 px past the bottom edge/);
    assert.match(p[1], /\.tbtns .* 12 px past the top edge/);
});

test('every pair is checked once', () => {
    const p = hudProblems([box('a', 0, 0, 50, 50), box('b', 10, 10, 50, 50), box('c', 20, 20, 50, 50)], 400, 400);
    assert.equal(p.length, 3);
});
