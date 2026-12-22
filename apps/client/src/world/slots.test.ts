import { describe, expect, it } from 'vitest';
import { AGAIN, inSlots, runSlots, stepThrough } from './slots.ts';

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
    it('runs a step again that has more to do, a frame at a time, before what comes after it', async () => {
        const c = clock(), ran: string[] = [];
        let left = 3, done = false;
        const all = inSlots([() => { ran.push(`rails ${left}`); c.take(5)(); return --left ? AGAIN : undefined; }, () => { ran.push('garden'); }]).then(() => { done = true; });
        const other = inSlots([() => { ran.push('other'); }]);
        runSlots(4, c.now);
        expect(ran).toEqual(['rails 3']);
        runSlots(4, c.now);
        await Promise.resolve();
        expect([ran.length, done]).toEqual([2, false]);
        runSlots(4, c.now); runSlots(4, c.now);
        await Promise.all([all, other]);
        expect(ran).toEqual(['rails 3', 'rails 2', 'rails 1', 'garden', 'other']);
    });
    it('is done at once with nothing to do', async () => { await inSlots([]); runSlots(5); });
    it('builds a generator a part a step, the parts right after each other, as long as there is time', async () => {
        const c = clock(), ran: string[] = [];
        function* house() { ran.push('walls'); c.take(3)(); yield; ran.push('roof'); c.take(3)(); yield; ran.push('signs'); c.take(3)(); }
        const other = inSlots([() => ran.push('other')]);
        const built = stepThrough(house(), () => false);
        const later = inSlots([() => ran.push('later')]);
        runSlots(5, c.now);
        // other was queued first; then the house's parts back to back, until the frame's time is up
        expect(ran).toEqual(['other', 'walls', 'roof']);
        // the rest of the house, then (time left) the job queued after it
        runSlots(5, c.now);
        expect(ran).toEqual(['other', 'walls', 'roof', 'signs', 'later']);
        expect(await built).toBe(true);
        await Promise.all([other, later]);
    });
    it('stops a building that went away before it was done, and runs its finally', async () => {
        let gone = false, closed = false;
        const ran: number[] = [];
        function* house() { try { ran.push(1); yield; ran.push(2); yield; ran.push(3); } finally { closed = true; } }
        const built = stepThrough(house(), () => gone);
        runSlots(0);
        gone = true;
        runSlots(100);
        expect(await built).toBe(false);
        expect(ran).toEqual([1]);
        expect(closed).toBe(true);
    });
    it('rejects when a part throws', async () => {
        function* bad() { yield; throw new Error('no wall'); }
        const built = stepThrough(bad(), () => false).catch((e: Error) => e.message);
        runSlots(100);
        expect(await built).toBe('no wall');
    });
});
