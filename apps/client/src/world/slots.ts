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

const waiting: { step: () => void; far: () => number; done: () => void; failed: (e: unknown) => void }[] = [];

/** Runs `step` in the frames to come; of those that wait when a turn comes, the one whose `far` is least then goes first
 *  (hand-made houses, in the order one sees them: Tile.tsx). */
export function nearestFirst(step: () => void, far: () => number): Promise<void> {
    return new Promise((done, failed) => {
        waiting.push({ step, far, done, failed });
        queue.push({
            step: () => {
                const all = waiting.map((w) => w.far()), next = waiting.splice(all.indexOf(Math.min(...all)), 1)[0]!;
                try { next.step(); next.done(); } catch (e) { next.failed(e); }
            },
            failed: () => {},
        });
    });
}

/** Something built in parts (a hand-made building or tile, world/steps.ts): a generator that yields
 *  between them. */
export type Parts = Iterator<unknown, unknown, undefined>;

/** What something made in parts gives, all of it at once. */
export function whole<T>(parts: Iterator<unknown, T, undefined>): T {
    for (;;) { const s = parts.next(); if (s.done) return s.value; }
}

/** So many buildings may stand half made at a time: each holds all of its triangles in full until it is done, and with a
 *  town coming thirty of them did (docs/agents/29-perf.md). The one begun first is then finished before anything else. */
export const HALF_MADE = 4;
const half: Job[] = [];
function finishFirst() {
    const at = half.length > HALF_MADE ? queue.indexOf(half[0]!) : -1;
    if (at > 0) queue.unshift(...queue.splice(at, 1));
}

/** Builds `parts` over the frames to come: a part (up to its next `yield`) a step, the next right
 *  after it in the same frame while there is time, so one building's parts don't wait behind every
 *  other tile's. Stops, and finishes the generator (`return()`, so its `finally` runs), once `gone()`
 *  says so. Resolves true when all is built, false when it was stopped; rejects when a part throws.
 *  `run` wraps each part (to time it); `holds`: it holds much until it is done (HALF_MADE). */
export function stepThrough(parts: Parts, gone: () => boolean, run: (part: () => void) => void = (f) => f(), holds = false): Promise<boolean> {
    return new Promise((done, reject) => {
        const over = () => { const i = half.indexOf(job); if (i >= 0) { half.splice(i, 1); finishFirst(); } };
        const job: Job = {
            step: () => {
                if (gone()) { over(); parts.return?.(undefined); done(false); return; }
                let end = false;
                run(() => { end = !!parts.next().done; });
                if (!end) return AGAIN;
                over();
                done(true);
            },
            failed: (e) => { over(); try { parts.return?.(undefined); } finally { reject(e); } },
        };
        queue.push(job);
        if (holds) { half.push(job); finishFirst(); }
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

/** What is still missing of the town where the player is: the ground under them; the tiles right round that one; or neither. */
export type Missing = 'ground' | 'round' | '';
/** How long steps may take in a frame, when the last one took `frame` ms: a little; much while the player waits for the ground; and
 *  something between until the tiles round them stand too, so the town doesn't come in spoonfuls once there is a first piece of it.
 *  A slow machine's frames are long anyway. */
export const slotTime = (frame: number, missing: Missing) => (missing === 'ground' ? Math.max(40, frame * 0.5) : missing === 'round' ? Math.min(60, Math.max(10, frame * 0.35)) : Math.min(60, Math.max(4, frame * 0.25)));
