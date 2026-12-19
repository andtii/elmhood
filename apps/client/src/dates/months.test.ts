import { describe, expect, it } from 'vitest';
import { MONTHS, dayMonth, dayMonthOf } from './months.ts';

describe('month names', () => {
    it('writes "20 juni" from numbers and from dates', () => {
        expect(MONTHS).toHaveLength(12);
        expect(dayMonth(6, 20)).toBe('20 juni');
        expect(dayMonthOf('06-20')).toBe('20 juni');
        expect(dayMonthOf('2026-12-08')).toBe('8 december');
    });
});
