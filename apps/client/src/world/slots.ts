// Work that is too much for one frame, spread over several: a list of short steps, as many a frame
// as there is time for. TileStreamer.tsx runs them. Pure.

/** What a step returns that has more to do: it is run again, before what comes after it. */
export const AGAIN = Symbol('again');
/** A piece of work for one frame. */
export type Step = () => unknown;

type Job = { step: Step; failed: (e: unknown) => void; last?: () => void };
const queue: Job[] = [];

/** Runs the steps, in order, over the frames to come; resolves after the last. One that throws ends it, one that returns AGAIN is run again. */
export function inSlots(steps: Step[]): Promise<void> {
    return new Promise((done, reject) => {
        if (!steps.length) { done(); return; }
        const jobs: Job[] = [];
        const failed = (e: unknown) => {
            for (let i = queue.length - 1; i >= 0; i--) if (jobs.includes(queue[i]!)) queue.splice(i, 1);
            reject(e);
        };
        steps.forEach((step, i) => jobs.push({ step, failed, last: i === steps.length - 1 ? done : undefined }));
        queue.push(...jobs);
    });
}

/** Something built in parts (a hand-made building or tile, world/steps.ts): a generator that yields
 *  between them. */
export type Parts = Iterator<unknown, unknown, undefined>;

/** Builds `parts` over the frames to come: a part (up to its next `yield`) a step, the next right
 *  after it in the same frame while there is time, so one building's parts don't wait behind every
 *  other tile's. Stops, and finishes the generator (`return()`, so its `finally` runs), once `gone()`
 *  says so. Resolves true when all is built, false when it was stopped; rejects when a part throws.
 *  `run` wraps each part (to time it). */
export function stepThrough(parts: Parts, gone: () => boolean, run: (part: () => void) => void = (f) => f()): Promise<boolean> {
    return new Promise((done, reject) => {
        const job: Job = {
            step: () => {
                if (gone()) { parts.return?.(undefined); done(false); return; }
                let end = false;
                run(() => { end = !!parts.next().done; });
                if (!end) return AGAIN;
                done(true);
            },
            failed: (e) => { try { parts.return?.(undefined); } finally { reject(e); } },
        };
        queue.push(job);
    });
}

/** Is there work waiting for its turn? */
export const slotsWait = () => queue.length > 0;

/** Runs steps for about `ms` milliseconds: one at least. */
export function runSlots(ms: number, now: () => number = () => performance.now()) {
    const t0 = now();
    while (queue.length) {
        const job = queue.shift()!;
        try { if (job.step() === AGAIN) queue.unshift(job); else job.last?.(); } catch (e) { job.failed(e); }
        if (now() - t0 >= ms) return;
    }
}

/** How long steps may take in a frame, when the last one took `frame` ms: a little; `urgent`
 *  (the player waits for the ground), much. A slow machine's frames are long anyway. */
export const slotTime = (frame: number, urgent: boolean) => (urgent ? Math.max(40, frame * 0.5) : Math.min(60, Math.max(4, frame * 0.25)));
