// Has light cells made in a worker (light.worker.ts); where there is none, on the spot.
import { workLight, type LightJob } from './lightJob.ts';
import type { LightCell } from './lightWork.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined', asked = 0;
const waiting = new Map<number, { job: LightJob; done(c: LightCell): void; failed(e: unknown): void }>();

function here(n: number) {
    const w = waiting.get(n);
    if (!w) return;
    waiting.delete(n);
    workLight(w.job).then(w.done, w.failed);
}

function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('./light.worker.ts', import.meta.url), { type: 'module', name: 'light' });
    } catch { broken = true; return null; }
    worker.onmessage = ({ data: { n, cell, error } }: MessageEvent<{ n: number; cell?: LightCell; error?: string }>) => {
        const w = waiting.get(n);
        waiting.delete(n);
        if (cell) w?.done(cell); else w?.failed(new Error(error));
    };
    worker.onerror = (e) => {
        console.warn(`no light worker: ${e.message}`);
        broken = true; worker = null;
        for (const n of [...waiting.keys()]) here(n);
    };
    return worker;
}

export function makeLight(job: LightJob): Promise<LightCell> {
    return new Promise((done, failed) => {
        const n = ++asked;
        waiting.set(n, { job, done, failed });
        const w = open();
        // the rails are copied, not handed over: if the worker fails, the cell is made here from the same job
        if (w) w.postMessage({ n, job }); else here(n);
    });
}
