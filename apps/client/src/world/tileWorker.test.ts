import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TileJob, TileWork } from './tileWork.ts';
import { tileHands } from './tileWorker.ts';

const job = (id: string) => ({ tile: { id } }) as TileJob, work = (by: string) => ({ by }) as never as TileWork;
type Fake = { got: { n: number; job: TileJob }[]; gone: boolean; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null; postMessage(m: unknown): void; terminate(): void };
let made: Fake[] = [];
const open = () => { const f: Fake = { got: [], gone: false, onmessage: null, onerror: null, postMessage(m) { f.got.push(m as Fake['got'][0]); }, terminate() { f.gone = true; } }; made.push(f); return f as never; };
/** The `k`th worker is done with its oldest. */
const finish = (k: number) => { const { n, job: j } = made[k]!.got.shift()!; made[k]!.onmessage!({ data: { n, work: work(`${k} ${j.tile.id}`) } } as MessageEvent); };
beforeEach(() => { made = []; vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('tileHands', () => {
    it('has one worker for one tile, a second while there is a queue, and lets that go when it has nothing to do', async () => {
        const t = tileHands(open, 2, () => work('here')), a = t.work(job('a'));
        expect(made).toHaveLength(1);
        const rest = ['b', 'c', 'd'].map((id) => t.work(job(id)));
        expect(made.map((m) => m.got.map((g) => g.job.tile.id).join())).toEqual(['a,c', 'b,d']);
        finish(1); finish(0); finish(1); finish(0);
        expect(await Promise.all([a, ...rest])).toEqual(['0 a', '1 b', '0 c', '1 d'].map(work));
        vi.advanceTimersByTime(20_000);
        expect(made.map((m) => m.gone)).toEqual([false, true]);
        void t.work(job('e'));
        expect([made.length, made[0]!.got.length]).toEqual([2, 1]);
    });
    it('keeps to one where that is the most', () => {
        const t = tileHands(open, 1, () => work('here'));
        for (const id of ['a', 'b', 'c']) void t.work(job(id));
        expect([made.length, made[0]!.got.length]).toEqual([1, 3]);
    });
    it('gives what a worker that fails had to the other one, and makes it here when there is none', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const t = tileHands(open, 2, (j) => work(`here ${j.tile.id}`)), a = t.work(job('a')), b = t.work(job('b'));
        made[1]!.onerror!({ message: 'no' } as ErrorEvent);
        made[0]!.onmessage!({ data: { n: 1, error: 'no such tile' } } as MessageEvent);
        expect(await a).toEqual(work('here a'));
        expect(made).toHaveLength(2);   // (no third)
        const at = made.findLastIndex((m) => m.got.some((g) => g.job.tile.id === 'b'));
        made[at]!.got = made[at]!.got.filter((g) => g.job.tile.id === 'b'); finish(at);
        expect(await b).toEqual(work(`${at} b`));
        const none = tileHands(() => { throw new Error('not here'); }, 2, (j) => work(`here ${j.tile.id}`));
        expect(await none.work(job('c'))).toEqual(work('here c'));
    });
});
