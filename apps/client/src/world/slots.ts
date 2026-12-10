// Work that is too much for one frame, spread over several: a list of short steps, as many a frame
// as there is time for. TileStreamer.tsx runs them. Pure.

type Job = { step: () => void; failed: (e: unknown) => void; last?: () => void };
const queue: Job[] = [];

/** Runs the steps, in order, over the frames to come; resolves after the last. One that throws ends it. */
export function inSlots(steps: (() => void)[]): Promise<void> {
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

/** Runs steps for about `ms` milliseconds: one at least. */
export function runSlots(ms: number, now: () => number = () => performance.now()) {
    const t0 = now();
    while (queue.length) {
        const job = queue.shift()!;
        try { job.step(); job.last?.(); } catch (e) { job.failed(e); }
        if (now() - t0 >= ms) return;
    }
}

/** How long steps may take in a frame, when the last one took `frame` ms: a little; `urgent`
 *  (the player waits for the ground), much. A slow machine's frames are long anyway. */
export const slotTime = (frame: number, urgent: boolean) => (urgent ? Math.max(40, frame * 0.5) : Math.min(60, Math.max(4, frame * 0.25)));
