import { expect, test } from 'vitest';
import { cellUv, rowsFor } from './atlas.ts';

test('a sheet has as many rows as its notes take, ten at most', () => {
    expect([0, 1, 10, 11, 39, 100, 140].map(rowsFor)).toEqual([1, 1, 1, 2, 4, 10, 10]);
});
test('every note has a square of its own within the sheet, whatever its height', () => {
    for (const n of [1, 10, 39, 100]) {
        const rows = rowsFor(n), seen = new Set<string>();
        for (let i = 0; i < n; i++) {
            const [u0, v0, u1, v1] = cellUv(i, rows);
            expect(Math.min(u0, v0)).toBeGreaterThanOrEqual(0);
            expect(Math.max(u1, v1)).toBeLessThanOrEqual(1);
            expect((u1 - u0) * 2048).toBeCloseTo((v1 - v0) * rows * 204, 6);   // square, in the canvas' own pixels
            seen.add(`${Math.floor(u0 * 2048 / 204)},${Math.floor((1 - v1) * rows)}`);
        }
        expect(seen.size).toBe(n);
    }
});
