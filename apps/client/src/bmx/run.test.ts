import { describe, expect, it } from 'vitest';
import { LONG, happened, newRun, tick, type Show } from './run.ts';
import { LINK } from './tricks.ts';

const land = (...got: [string, number][]) => ({ type: 'land', hard: 2, got, air: 0.6 }) as const;
describe('a turn in the factory', () => {
    it('keeps a combo while one is in the air, and counts it in a while after the last landing', () => {
        const r = newRun('free'), best = { clock: 0, combo: 0 }, out: Show[] = []; happened(r, land(['Barspin', 300]), out); tick(r, LINK - 0.1, false, best, out); tick(r, 5, true, best, out); expect(r.score).toBe(0); happened(r, land(['Tailwhip', 400]), out); tick(r, LINK + 0.1, false, best, out); expect(r.score).toBe(1050); expect(best.combo).toBe(1050); expect(out.at(-1)).toMatchObject({ type: 'banked', record: true });
    });
    it('takes the combo away in a fall, and nothing that was counted in', () => { const r = newRun('free'), best = { clock: 0, combo: 0 }, out: Show[] = []; happened(r, land(['180', 120]), out); tick(r, 3, false, best, out); happened(r, land(['180', 120]), out); happened(r, { type: 'crash', why: 'hard' }, out); tick(r, 3, false, best, out); expect(r.score).toBe(120); expect(out.at(-1)).toEqual({ type: 'lost', points: 120 }); });
    it('lets the last jump land when the two minutes are out', () => { const r = newRun('clock'), best = { clock: 0, combo: 0 }, out: Show[] = []; tick(r, LONG + 1, true, best, out); expect(r.over).toBe(false); happened(r, land(['360', 300]), out); tick(r, 0.01, false, best, out); expect(r.over).toBe(true); expect(out.at(-1)).toEqual({ type: 'over', points: 300, record: true }); });
    it('never ends when one rides freely', () => { const r = newRun('free'), out: Show[] = []; tick(r, 9999, false, { clock: 0, combo: 0 }, out); expect(r.over).toBe(false); });
});
