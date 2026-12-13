// Has mid blocks made in a worker (mid.worker.ts). Where there is no worker, they are made on the
// spot (the fetch and the picture are asynchronous anyway; the meshing is a few ms).
import { workMid, type MidJob, type MidWork } from './work.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined', asked = 0;
const waiting = new Map<number, { job: MidJob; done(w: MidWork): void; failed(e: unknown): void }>();

function here(n: number) {
    const w = waiting.get(n);
    if (!w) return;
    waiting.delete(n);
    workMid(w.job).then(w.done, w.failed);
}

function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('./mid.worker.ts', import.meta.url), { type: 'module', name: 'mid' });
    } catch { broken = true; return null; }
    worker.onmessage = ({ data: { n, work, error } }: MessageEvent<{ n: number; work?: MidWork; error?: string }>) => {
        const w = waiting.get(n);
        waiting.delete(n);
        if (work) w?.done(work); else w?.failed(new Error(error));
    };
    worker.onerror = (e) => {
        console.warn(`no mid worker: ${e.message}`);
        broken = true; worker = null;
        for (const n of [...waiting.keys()]) here(n);
    };
    return worker;
}

export function makeMid(job: MidJob): Promise<MidWork> {
    return new Promise((done, failed) => {
        const n = ++asked;
        waiting.set(n, { job, done, failed });
        const w = open();
        if (w) w.postMessage({ n, job }); else here(n);
    });
}
