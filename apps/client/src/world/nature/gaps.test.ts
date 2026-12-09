import { describe, expect, it } from 'vitest';
import { cutLine } from './gaps.ts';

describe('barrier gaps', () => {
    it('leaves a line alone without gaps or away from them', () => {
        expect(cutLine([[0, 0], [10, 0]], [])).toEqual([[[0, 0], [10, 0]]]);
        expect(cutLine([[0, 0], [10, 0]], [{ x: 5, z: 5, r: 1 }])).toEqual([[[0, 0], [10, 0]]]);
    });
    it('cuts the middle out of a straight rail', () => {
        const r = cutLine([[0, 0], [10, 0]], [{ x: 5, z: 0, r: 2 }]);
        expect(r.length).toBe(2);
        expect(r[0]![r[0]!.length - 1]![0]).toBeCloseTo(3);
        expect(r[1]![0]![0]).toBeCloseTo(7);
        expect(r[1]![r[1]!.length - 1]).toEqual([10, 0]);
    });
    it('keeps corners, and drops a line that starts inside a gap', () => {
        const r = cutLine([[0, 0], [4, 0], [4, 4], [0, 4]], [{ x: 0, z: 0, r: 1 }]);
        expect(r.length).toBe(1);
        expect(r[0]![0]![0]).toBeCloseTo(1);
        expect(r[0]!.slice(1)).toEqual([[4, 0], [4, 4], [0, 4]]);
    });
});
