import { describe, expect, it } from 'vitest';
import { clearTrees, distToLine, type Clearing } from './clearings.ts';

type Tree = [number, number, number, string?];
const tile = (trees: Tree[]) => ({ id: 'x', trees });

describe('tree clearings', () => {
    it('measures to a point and to a bent line', () => {
        expect(distToLine([3, 4], [[0, 0]])).toBeCloseTo(5);
        expect(distToLine([5, 2], [[0, 0], [10, 0]])).toBeCloseTo(2);
        expect(distToLine([12, 0], [[0, 0], [10, 0]])).toBeCloseTo(2);   // past the end
        expect(distToLine([11, 5], [[0, 0], [10, 0], [10, 10]])).toBeCloseTo(1);
    });
    it('leaves a tile alone without clearings, or with none touching a tree', () => {
        const t = tile([[0, 0, 1, 'f']]);
        expect(clearTrees(t, [])).toBe(t);
        expect(clearTrees(t, [{ pts: [[20, 0]], r: 3 }])).toBe(t);
    });
    it('removes scattered trees in a corridor and keeps mapped ones', () => {
        const cs: Clearing[] = [{ pts: [[0, 0], [20, 0]], r: 3 }];
        const t = tile([[5, 1, 1, 'f'], [5, 2.9, 1, 'fn'], [8, -1, 1, 'p'], [9, 0, 1, 'g'], [10, 0.5, 1, 't'], [12, 0, 1, 'tb'], [5, 3.5, 1, 'f'], [25, 0, 1, 'f'], [3, 0, 1]]);
        const c = clearTrees(t, cs);
        expect(c).not.toBe(t);
        expect(c.trees).toEqual([[10, 0.5, 1, 't'], [12, 0, 1, 'tb'], [5, 3.5, 1, 'f'], [25, 0, 1, 'f']]);
        expect(t.trees.length).toBe(9);   // the loaded data is untouched
    });
    it('clears a circle round one point', () => {
        const c = clearTrees(tile([[1, 1, 1, 'f'], [4, 0, 1, 'f']]), [{ pts: [[0, 0]], r: 3 }]);
        expect(c.trees).toEqual([[4, 0, 1, 'f']]);
    });
});
