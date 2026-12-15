import { describe, expect, it } from 'vitest';
import { sampleOf, type Start } from '@elmhood/protocol';
import { ago, cores, joinRows, mb, ms, percent, rate, startsToday, testSpans } from './serverText.ts';

describe('the server in words', () => {
    it('when tests ran', () => {
        const row = (at: number, tests: number) => ({ at, span: 60_000, tests }) as ReturnType<typeof sampleOf>;
        expect(testSpans([row(60_000, 0), row(120_000, 5), row(180_100, 9), row(240_000, -1), row(300_000, 3)])).toEqual([[60_000, 180_100], [240_000, 300_000]]);
    });
    it('numbers', () => {
        expect([mb(27_824_128), mb(268_435_456), ms(66.8), ms(1.25), percent(0.2), percent(0.005), rate(1_594_000), rate(900)]).toEqual(['27 MB', '256 MB', '67 ms', '1,3 ms', '20 %', '0,5 %', '1,5 MB/s', '0,9 kB/s']);
        expect([cores(0.0625), cores(2), cores(0.3)]).toEqual(['1/16 kärna', '2 kärnor', '30 % av en kärna']);
    });
    it('how long ago', () => {
        expect([ago(5000), ago(5000, true), ago(185_000), ago(7_500_000, true), ago(100 * 3_600_000)]).toEqual(['nyss', 'under en minut', '3 min sedan', '2 h 5 min', '4 d 4 h sedan']);
    });
    it('joins the minutes, each once, a day of them', () => {
        const at = (...t: number[]) => t.map((x) => ({ ...sampleOf([]), at: x }));
        expect(joinRows(at(1, 2, 3), at(2, 3, 4), 1).map((s) => s.at)).toEqual([2, 3, 4]);
        expect(joinRows([], at(5), 0).map((s) => s.at)).toEqual([5]);
    });
    it("counts today's starts by the Swedish day", () => {
        const at = (iso: string): Start => ({ at: Date.parse(iso), why: 'sleep', code: null, commit: '' });
        expect(startsToday([at('2026-12-14T22:59:00Z'), at('2026-12-14T23:01:00Z'), at('2026-12-15T10:00:00Z')], Date.parse('2026-12-15T12:00:00Z')).length).toBe(2);
    });
});
