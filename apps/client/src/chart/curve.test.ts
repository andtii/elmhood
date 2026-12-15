import { describe, expect, it } from 'vitest';
import { H, highest, nearest, niceTop, paths, runs, W, type Point } from './curve.ts';

describe('curve', () => {
    it('goes to a round number that holds the largest value', () => {
        expect([0, -1, 0.3, 1, 1.1, 67, 100, 101, 205, 260].map((v) => niceTop(v))).toEqual([1, 1, 0.5, 1, 2, 100, 100, 200, 250, 500]);
        expect(niceTop(60 * 1024, 1024)).toBe(100 * 1024);
    });
    const pts: Point[] = [[0, 1], [10, 2], [20, null], [30, 3], [40, 4], [100, 5], [200, 6]];
    it('breaks where nothing is known or nothing was measured', () => {
        expect(runs(pts, 0, 150, 15)).toEqual([[[0, 1], [10, 2]], [[30, 3], [40, 4]], [[100, 5]]]);
        expect(runs([], 0, 1, 1)).toEqual([]);
    });
    it('draws from the floor to the top, and a lone point too', () => {
        const p = paths([[[0, 0], [100, 10]]], 0, 100, 10);
        expect(p.line).toBe(`M0 ${H}L${W} 0`);
        expect(p.area).toBe(`M0 ${H}L0 ${H}L${W} 0L${W} ${H}Z`);
        expect(paths([[[50, 5]]], 0, 100, 10).line).toBe('M300 50L301.5 50');
    });
    it('keeps the peaks of a long one', () => {
        expect(highest(pts, 25)).toEqual([[10, 2], [40, 4], [100, 5], [200, 6]]);
        expect(highest([[0, null], [1, null], [2, 7]], 10)).toEqual([[2, 7]]);
    });
    it('finds the point under the pointer, never an unknown one', () => {
        expect([0, 18, 24, 80, 190].map((t) => nearest(pts, t, 0, 150))).toEqual([0, 1, 3, 5, 5]);
        expect(nearest([[0, null]], 0, 0, 1)).toBe(-1);
    });
});
