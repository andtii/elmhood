import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gridHeight, sampleGrid } from './gridHeight.ts';

// 3 × 3 samples 5 m apart from (100, -50); only the middle one is raised
const g = { step: 5, n: 3, origin: [100, -50] as [number, number], heights: [0, 0, 0, 0, 10, 0, 0, 0, 0] };

test('at a sample it is the sample, along the split and off it what the two triangles have', () => {
    assert.equal(sampleGrid(g, 105, -45), 10);
    assert.ok(Math.abs(sampleGrid(g, 102.5, -47.5) - 5) < 1e-9); // half way along the split of the first square
    // the square to the right of it has the raised corner off its split: a flat triangle beyond the diagonal
    assert.equal(sampleGrid(g, 109, -49), 0);
    assert.ok(Math.abs(sampleGrid(g, 106, -46) - 6) < 1e-9);
});

test('outside the grid it is the edge, and never a sample that is not there', () => {
    assert.equal(sampleGrid(g, 0, 0), 0);
    assert.ok(sampleGrid(g, 500, 500) < 0.01);
    assert.ok(Number.isFinite(gridHeight(Float32Array.from(g.heights), 3, 5, 100, -50, 110, -40)));
});
