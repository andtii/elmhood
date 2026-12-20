import { expect, it } from 'vitest';
import { layOut } from './drawnBoards.ts';

it('boards share a texture in rows, none over another', () => {
    const sizes = Array.from({ length: 9 }, (_, i): [number, number] => [300, 400 + i]), { at, w, h } = layOut(sizes, 1000);
    expect(w).toBeLessThanOrEqual(1000);
    at.forEach(([x, y], i) => {
        expect([x >= 0, x + 300 <= w, y + sizes[i]![1] <= h]).toEqual([true, true, true]);
        at.forEach(([x2, y2], j) => { if (j > i) expect(x + 300 < x2 || x2 + 300 < x || y + sizes[i]![1] < y2 || y2 + sizes[j]![1] < y).toBe(true); });
    });
    expect(layOut([[1386, 936]])).toEqual({ at: [[0, 0]], w: 1386, h: 936 });
});
