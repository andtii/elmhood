// Has tiles made in a worker (tile.worker.ts), one after the other. Where there is no worker, or
// it fails, they are made on the spot.
import { workTile, type TileJob, type TileWork } from './tileWork.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined', asked = 0;
const waiting = new Map<number, { job: TileJob; done(w: TileWork): void; failed(e: unknown): void }>();

function here(n: number) {
    const w = waiting.get(n);
    if (!w) return;
    waiting.delete(n);
    try { w.done(workTile(w.job)); } catch (e) { w.failed(e); }
}

function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('./tile.worker.ts', import.meta.url), { type: 'module', name: 'tiles' });
    } catch { broken = true; return null; }
    worker.onmessage = ({ data: { n, work, error } }: MessageEvent<{ n: number; work?: TileWork; error?: string }>) => {
        if (!work) { console.warn(`tile worker: ${error}`); here(n); return; }
        const w = waiting.get(n);
        waiting.delete(n);
        w?.done(work);
    };
    worker.onerror = (e) => {   // it didn't start
        console.warn(`no tile worker: ${e.message}`);
        broken = true; worker = null;
        for (const n of [...waiting.keys()]) here(n);
    };
    return worker;
}

/** Start the worker before there is a tile for it: its script takes a phone a while, beside the page. */
export function workerAhead(): void { open(); }

export function workOn(job: TileJob): Promise<TileWork> {
    return new Promise((done, failed) => {
        const n = ++asked;
        waiting.set(n, { job, done, failed });
        const w = open();
        if (w) w.postMessage({ n, job }); else here(n);
    });
}
