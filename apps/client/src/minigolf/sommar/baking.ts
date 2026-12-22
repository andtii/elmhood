// Has the island worked out by a few workers at once; should one fail, the page does it itself.
import { jobs, join, work, type Baked, type Fineness } from './bake.ts';

export function bakeLand(fine: Fineness, say: (part: number) => void = () => {}): Promise<Baked> {
    const all = jobs(), out: Baked[] = [], hands: Worker[] = [], many = Math.min(all.length, Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)));
    return new Promise<Baked>((ok, no) => {
        let next = 0, done = 0;
        for (let k = 0; k < many; k++) {
            const w = new Worker(new URL('./land.worker.ts', import.meta.url), { type: 'module', name: 'sommar' }), give = () => { if (next < all.length) w.postMessage({ n: next, job: all[next++], fine }); };
            w.onmessage = (e: MessageEvent<{ n: number; baked: Baked }>) => { out[e.data.n] = e.data.baked; say(++done / all.length); if (done === all.length) ok(join(out)); else give(); };
            w.onerror = (e) => no(new Error(e.message || 'land.worker')); hands.push(w); give();
        }
    }).catch(() => join(all.map((j) => work(j, fine)))).finally(() => { for (const w of hands) w.terminate(); });
}
