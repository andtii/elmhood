import { describe, expect, it } from 'vitest';
import { levelAt } from './levels.ts';
import { waterOf, cache } from './farFiles.ts';

describe('one level for each lake (town/lakes.gen.json)', () => {
    it('Möckeln has one level from end to end, across its blocks; land and ponds have none', async () => {
        for (const [bx, by] of [[0, 0], [-1, 0], [0, 1], [-1, 1]]) await waterOf(bx, by);
        const at = (x: number, z: number) => levelAt(x, z, (bx, by) => cache.get(`${bx}_${by}`) ?? null);
        const a = at(1000, -3400);
        expect(a).toBeCloseTo(136.38, 3);
        expect(at(-575, -4995)).toBe(a);
        expect(at(-200, -3600)).toBe(a);
        expect(Number.isNaN(at(2495, -5485))).toBe(true);
    }, 60_000);
});
