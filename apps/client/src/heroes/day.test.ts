import { describe, expect, it } from 'vitest';
import { HERO_DAY_END, heroDayAt } from './day.ts';

describe('hjältedagen', () => {
    it('is on until 11:00 Swedish time on 17 December', () => {
        expect(heroDayAt(Date.UTC(2026, 11, 16, 12, 0), null)).toBe(true);
        expect(heroDayAt(Date.UTC(2026, 11, 17, 9, 59), null)).toBe(true);
        expect(heroDayAt(HERO_DAY_END, null)).toBe(false);
        expect(heroDayAt(Date.UTC(2026, 11, 18, 12, 0), null)).toBe(false);
    });
    it('?heroes= overrides the clock', () => {
        expect(heroDayAt(Date.UTC(2027, 0, 1), 'on')).toBe(true);
        expect(heroDayAt(Date.UTC(2026, 11, 16, 12, 0), 'off')).toBe(false);
    });
});
