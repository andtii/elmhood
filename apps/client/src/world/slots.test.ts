import { describe, expect, it } from 'vitest';
import { AGAIN, HALF_MADE, inSlots, nearestFirst, runSlots, slotTime, stepThrough } from './slots.ts';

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
    it('takes the nearest of those that wait when a turn comes, wherever each stood in the line', async () => {
        const ran: string[] = [], far = { a: 90, b: 40, c: 60 };
        const all = (['a', 'b', 'c'] as const).map((k) => nearestFirst(() => { ran.push(k); far.a = 5; }, () => far[k]));   // (one walks on: a is near then)
        const bad = nearestFirst(() => { throw new Error('no'); }, () => 1000).catch((e: Error) => e.message);
        runSlots(100);
        await Promise.all(all);
        expect(ran).toEqual(['b', 'a', 'c']);
        expect(await bad).toBe('no');
    });
    it('lets only a few that hold much stand half made: the first begun is finished before more are begun', async () => {
        let held = 0, most = 0;
        const ran: number[] = [], built: Promise<boolean>[] = [];
        function* house(k: number) { yield; yield; held--; ran.push(k); if (k === 3) throw new Error('no roof'); }
        const mounts = inSlots(Array.from({ length: 12 }, (_, k) => () => { most = Math.max(most, ++held); built.push(stepThrough(house(k), () => k === 5, undefined, true).catch(() => false)); if (k === 5) held--; }));
        runSlots(1000);
        await mounts;
        expect(await Promise.all(built)).toEqual(Array.from({ length: 12 }, (_, k) => k !== 3 && k !== 5));
        expect(most).toBe(HALF_MADE + 1);
        expect(ran).toEqual([0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]);
    });
    it('gives the ground under the player most of a frame, the tiles round it some, and the rest a little', () => {
        const at = (frame: number) => (['ground', 'round', ''] as const).map((m) => Math.round(slotTime(frame, m)));
        expect(at(16)).toEqual([40, 10, 4]);
        expect(at(100)).toEqual([50, 35, 25]);
        expect(at(1000)).toEqual([500, 60, 60]);
    });
});
