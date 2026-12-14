// Has light cells made in a worker (light.worker.ts); where there is none, on the spot.
import { workLakes, workLight, type LakeJob, type LightJob } from './lightJob.ts';
import type { LightCell } from './lightWork.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined', asked = 0;
const waiting = new Map<number, { job: LightJob; done(c: LightCell): void; failed(e: unknown): void }>();
type Lakes = { heights: Float32Array; shore: Float32Array } | null;
const fields = new Map<number, { done(h: Lakes): void; failed(e: unknown): void }>();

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
    worker.onmessage = ({ data: { n, cell, got, error } }: MessageEvent<{ n: number; cell?: LightCell; got?: Lakes; error?: string }>) => {
        const f = fields.get(n);
        if (f) { fields.delete(n); if (error === undefined) f.done(got ?? null); else f.failed(new Error(error)); return; }
        const w = waiting.get(n);
        waiting.delete(n);
        if (cell) w?.done(cell); else w?.failed(new Error(error));
    };
    worker.onerror = (e) => {
        console.warn(`no light worker: ${e.message}`);
        broken = true; worker = null;
        for (const n of [...waiting.keys()]) here(n);
        for (const [n, f] of [...fields]) { fields.delete(n); f.failed(new Error('no light worker')); }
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

/** A town tile's ground with its lakes (lightJob.ts workLakes), from the light worker, which has the far blocks:
 *  its heights and shore band, or null when its lakes change nothing. */
export function lakeHeights(job: LakeJob): Promise<Lakes> {
    return new Promise((done, failed) => {
        const n = ++asked;
        const w = open();
        if (!w) { workLakes(job).then(done, failed); return; }
        fields.set(n, { done, failed });
        w.postMessage({ n, lakes: job });
    });
}
