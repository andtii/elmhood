import { describe, expect, it } from 'vitest';
import { FAR, IN_FULL, MIDDLE, levelAt } from './fleet.ts';
import { carModels } from '../traffic/models.ts';

const at = (d: number, was?: number) => levelAt(d * d, was, 12, 28);

describe('levels', () => {
    it('in full near, the middle model further, far beyond', () => {
        expect(at(5)).toBe(IN_FULL);
        expect(at(20)).toBe(MIDDLE);
        expect(at(40)).toBe(FAR);
    });
    it('a car swaying about a switch stays at the level it was at', () => {
        let was = at(11.5);
        for (const d of [12.3, 11.8, 12.6, 11.4, 12.9]) { was = at(d, was); expect(was).toBe(IN_FULL); }
        expect(at(13.2, was)).toBe(MIDDLE);
        was = MIDDLE;
        for (const d of [11.7, 12.4, 11.2]) { was = at(d, was); expect(was).toBe(MIDDLE); }
        expect(at(10.8, was)).toBe(IN_FULL);
        for (const d of [27.5, 28.6, 27.2]) expect(at(d, MIDDLE)).toBe(MIDDLE);
        for (const d of [28.5, 27.4, 28.9]) expect(at(d, FAR)).toBe(FAR);
        expect(at(26.8, FAR)).toBe(MIDDLE);
        expect(at(29.2, MIDDLE)).toBe(FAR);
    });
    it('a car that comes back from far off is drawn where it is now', () => {
        expect(at(5, FAR)).toBe(IN_FULL);
        expect(at(12.5, FAR)).toBe(MIDDLE);
        expect(at(40, IN_FULL)).toBe(FAR);
    });
    it('the middle model is the near one with plainer wheels', () => {
        for (const { geo } of carModels()) {
            const [n0, n] = geo.userData.near as number[], [m0, m] = geo.userData.mid as number[], [W, M] = geo.userData.wheels as number[];
            const index = Array.from(geo.index!.array);
            // the same body, triangle for triangle, after each one's wheels
            expect(index.slice(m0 + M, m0 + m)).toEqual(index.slice(n0 + W, n0 + n));
            expect(M).toBeGreaterThan(0);
            expect(M / 3).toBeLessThan(W / 3 - 600);
        }
    });
});
