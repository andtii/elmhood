import { describe, expect, it } from 'vitest';
import { byDay, clock, when } from './when.ts';

// 00:30 on 22 December in Sweden, still the 21st in UTC
const NOW = Date.UTC(2026, 11, 21, 23, 30), H = 3600_000;

describe('moments in words', () => {
    it('goes by the Swedish day', () => {
        expect(when(NOW, NOW)).toBe('i dag kl. 00.30');
        expect(when(NOW - H, NOW)).toBe('i går kl. 23.30');
        expect(when(NOW - 25 * H, NOW)).toBe('20 december kl. 23.30');
        expect(clock(Date.UTC(2026, 6, 1, 10, 5))).toBe('12.05');
    });
    it('puts a list under its days, in its order', () => {
        const got = byDay([NOW, NOW - H, NOW - 2 * H, NOW - 25 * H], (t) => t, NOW);
        expect(got.map((g) => [g.title, g.list.length])).toEqual([['I dag', 1], ['I går', 2], ['20 december', 1]]);
    });
});
