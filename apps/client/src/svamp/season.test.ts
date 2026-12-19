import { describe, expect, it } from 'vitest';
import { KINDS, SOLD, countText, growing, inSeason, nextSeason, pickingSeason, priceOn } from './season.ts';

describe('mushrooms: the season and the price', () => {
    it('grows chanterelles in summer and autumn, yellowfoot into December, nothing in spring', () => {
        expect(growing('2026-07-15')).toEqual(['kantarell']);
        expect(growing('2026-09-10')).toEqual(['kantarell', 'trattkantarell', 'karljohan', 'flugsvamp']);
        expect(growing('2026-12-19')).toEqual(['trattkantarell']);
        expect(growing('2027-03-01')).toEqual([]);
        expect(inSeason('kantarell', '2026-06-20')).toBe(true);
        expect(inSeason('kantarell', '2026-06-19')).toBe(false);
        expect(pickingSeason('2027-02-01')).toBe(false);
        expect(nextSeason()).toBe('20 juni');
    });
    it('pays within 20 % of the ordinary price, the same all day, and nothing for the poisonous one', () => {
        for (const k of SOLD) for (const d of ['2026-07-01', '2026-08-15', '2026-10-03']) {
            const p = priceOn(k, d);
            expect(p).toBe(priceOn(k, d));
            expect(p).toBeGreaterThanOrEqual(Math.floor(KINDS[k].price * 0.8));
            expect(p).toBeLessThanOrEqual(Math.ceil(KINDS[k].price * 1.25));
        }
        expect(priceOn('flugsvamp', '2026-09-01')).toBe(0);
        const days = new Set(Array.from({ length: 20 }, (_, i) => priceOn('karljohan', `2026-09-${String(i + 1).padStart(2, '0')}`)));
        expect(days.size).toBeGreaterThan(2);
    });
    it('counts in Swedish', () => {
        expect(countText('kantarell', 1)).toBe('1 kantarell');
        expect(countText('kantarell', 4)).toBe('4 kantareller');
        expect(countText('karljohan', 2)).toBe('2 Karl Johan');
    });
});
