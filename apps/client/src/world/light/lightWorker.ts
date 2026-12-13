// Has light cells made in a worker (light.worker.ts); where there is none, on the spot.
import { lakeWindow, workLight, type LightJob } from './lightJob.ts';
import type { LightCell } from './lightWork.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined', asked = 0;
const waiting = new Map<number, { job: LightJob; done(c: LightCell): void; failed(e: unknown): void }>();
const fields = new Map<number, { done(w: Float32Array): void; failed(e: unknown): void }>();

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
    worker.onmessage = ({ data: { n, cell, win, error } }: MessageEvent<{ n: number; cell?: LightCell; win?: Float32Array; error?: string }>) => {
        const f = fields.get(n);
        if (f) { fields.delete(n); if (win) f.done(win); else f.failed(new Error(error)); return; }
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

/** The lake field over a town tile (tx, ty) (lightJob.ts lakeWindow), from the light worker, which has the far blocks. */
export function lakeField(url: string, tx: number, ty: number): Promise<Float32Array> {
    return new Promise((done, failed) => {
        const n = ++asked;
        const w = open();
        if (!w) { lakeWindow(url, tx, ty).then(done, failed); return; }
        fields.set(n, { done, failed });
        w.postMessage({ n, field: { url, tx, ty } });
    });
}
