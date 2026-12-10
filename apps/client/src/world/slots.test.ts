import { describe, expect, it } from 'vitest';
import { inSlots, runSlots } from './slots.ts';

describe('slots', () => {
    const clock = () => { let t = 0; return { now: () => t, take: (ms: number) => () => { t += ms; } }; };
    it('runs steps in order, as many as there is time for, and one at least', async () => {
        const c = clock(), ran: number[] = [];
        let done = false;
        const all = inSlots([1, 2, 3, 4].map((k) => () => { ran.push(k); c.take(3)(); })).then(() => { done = true; });
        runSlots(5, c.now);
        expect(ran).toEqual([1, 2]);
        runSlots(1, c.now);
        expect(ran).toEqual([1, 2, 3]);
        await Promise.resolve();
        expect(done).toBe(false);
        runSlots(5, c.now);
        await all;
        expect(ran).toEqual([1, 2, 3, 4]);
    });
    it('drops the rest of a list whose step throws, and goes on with the next list', async () => {
        const ran: string[] = [];
        const bad = inSlots([() => { throw new Error('no'); }, () => ran.push('never')]), good = inSlots([() => ran.push('good')]);
        const why = bad.catch((e: Error) => e.message);
        runSlots(100);
        expect(await why).toBe('no');
        await good;
        expect(ran).toEqual(['good']);
    });
    it('is done at once with nothing to do', async () => { await inSlots([]); runSlots(5); });
});
