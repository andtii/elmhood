// Has tiles made in a worker (tile.worker.ts), one after the other; on a strong computer in two while there is a queue (a visit's
// start, a jump), for one takes up to a second for a tile and the town then came at its pace. Where there is no worker, or it
// fails, they are made on the spot.
import { workTile, type TileJob, type TileWork } from './tileWork.ts';

type Hand = Pick<Worker, 'postMessage' | 'terminate'> & { onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Asked = { job: TileJob; done(w: TileWork): void; failed(e: unknown): void };
/** The second one goes when it has had nothing to do for so long (ms): it holds some hundred megabytes. */
const IDLE = 5000;

/** `open` gives a new worker, or throws; `most` at a time; `make` makes a tile here and now. */
export function tileHands(open: () => Hand, most: number, make: (job: TileJob) => TileWork) {
    const waiting = new Map<number, Asked>(), hands: { worker: Hand; has: Set<number>; bored?: ReturnType<typeof setTimeout> }[] = [];
    let broken = false, asked = 0;
    const here = (n: number) => {
        const w = waiting.get(n);
        if (!w) return;
        waiting.delete(n);
        try { w.done(make(w.job)); } catch (e) { w.failed(e); }
    };
    const add = () => {
        let worker: Hand;
        try { worker = open(); } catch { broken = !hands.length; return; }
        const hand: (typeof hands)[0] = { worker, has: new Set() };
        worker.onmessage = ({ data: { n, work, error } }: MessageEvent<{ n: number; work?: TileWork; error?: string }>) => {
            hand.has.delete(n);
            if (!hand.has.size && hand !== hands[0]) hand.bored = setTimeout(() => { worker.terminate(); hands.splice(hands.indexOf(hand), 1); }, IDLE);
            if (!work) { console.warn(`tile worker: ${error}`); here(n); return; }
            const w = waiting.get(n);
            waiting.delete(n);
            w?.done(work);
        };
        worker.onerror = (e) => {   // it didn't start
            console.warn(`no tile worker: ${e.message}`);
            hands.splice(hands.indexOf(hand), 1);
            broken ||= !hands.length; most = hands.length;   // (no other is tried)
            const left = [...hand.has];
            hand.has.clear();
            for (const n of left) give(n);
        };
        hands.push(hand);
    };
    const give = (n: number) => {
        if (!broken && (!hands.length || hands.length < most && hands.every((h) => h.has.size))) add();
        const hand = hands.reduce<(typeof hands)[0] | undefined>((a, b) => (a && a.has.size <= b.has.size ? a : b), undefined), w = waiting.get(n)!;
        if (!hand) { here(n); return; }
        clearTimeout(hand.bored);
        hand.has.add(n);
        hand.worker.postMessage({ n, job: w.job });
    };
    return {
        /** Opens the first one before there is a tile for it. */
        ahead() { if (!hands.length && !broken) add(); },
        work: (job: TileJob) => new Promise<TileWork>((done, failed) => { const n = ++asked; waiting.set(n, { job, done, failed }); give(n); }),
    };
}

const tiles = tileHands(() => new Worker(new URL('./tile.worker.ts', import.meta.url), { type: 'module', name: 'tiles' }), new URLSearchParams(location.search).get('hands') === '2' ? 2 : 1, workTile)   /* FOR TIMING ONLY: ?hands=2 */;

/** Start the worker before there is a tile for it: its script takes a phone a while, beside the page. */
export const workerAhead = (): void => tiles.ahead();
export const workOn = (job: TileJob): Promise<TileWork> => tiles.work(job);
