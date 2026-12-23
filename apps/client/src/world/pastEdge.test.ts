import { describe, expect, it } from 'vitest';
import { packPast, postKey, postOf, sampleGrid, unpackPast } from '../../../../packages/protocol/src/pastEdge.ts';

const hill = (i: number, j: number) => 100 + i * 0.3 + j * j * 0.05;
const g = { step: 5, n: 5, origin: [250, -250] as [number, number], heights: Array.from({ length: 25 }, (_, k) => hill(k % 5, Math.floor(k / 5))) };
const posts = new Map([[-1, 2], [-1, 3], [-2, 2], [-2, 3], [5, 0], [5, 1], [1, -1], [2, -1]].map(([i, j]) => [postKey(i!, j!), hill(i!, j!)]));

describe('the ground past a tile\'s edge', () => {
    it('comes back to the centimetre as it was sent', () => {
        for (const [i, j] of [[-7, 3], [60, -12], [0, 0]]) expect(postOf(postKey(i!, j!))).toEqual([i, j]);
        const past = unpackPast(g, packPast(g, posts))!;
        for (const [k, h] of posts) expect(Math.abs((past.get(k) ?? NaN) - h)).toBeLessThan(0.0051);
    });
    it('is the next tile\'s where it is known, the edge\'s where not, and changes nothing inside', () => {
        const past = unpackPast(g, packPast(g, posts)), more = { ...g, past };
        expect(sampleGrid(more, 250 - 7.5, -250 + 12.5)).toBeCloseTo((hill(-2, 2) + hill(-1, 3)) / 2, 1);
        expect(sampleGrid(more, 250 + 45, -250 + 12.5)).toBeCloseTo(sampleGrid(g, 250 + 45, -250 + 12.5));
        expect(sampleGrid(more, 261, -243)).toBe(sampleGrid(g, 261, -243));
    });
});
