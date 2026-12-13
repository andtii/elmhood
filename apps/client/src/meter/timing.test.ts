import { afterEach, describe, expect, it, vi } from 'vitest';
import { take, timed, timing } from './timing.ts';

afterEach(() => { timing.on = false; vi.restoreAllMocks(); });

describe('timed', () => {
    it('tells which thing took a system longest since it was last asked', () => {
        let t = 0;
        vi.spyOn(performance, 'now').mockImplementation(() => t);
        timing.on = true;
        const spent = new Map<string, number>(), what = new Map<string, string>();
        take(spent, what);
        for (const [ms, w] of [[5, 'a'], [30, 'b'], [10, 'c']] as const) timed('handgjort', () => { t += ms; }, w);
        timed('rita', () => { t += 3; });
        take(spent, what);
        expect(spent.get('handgjort')).toBe(45);
        expect([...what]).toEqual([['handgjort', 'b']]);
        take(spent, what);
        expect(what.size).toBe(0);
    });
});
