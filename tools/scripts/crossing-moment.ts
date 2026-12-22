// When the browser check's `crossing` step has the least to wait for: other trains close the crossing too, and which and
// when is known long ahead (closingsOf in packages/protocol/src/crossings.ts). Pure, tested in crossing-moment.test.ts.
import { BARRIER_UP } from '../../packages/protocol/src/crossings.ts';

/** A closing to come: when its light comes on and when it opens again (ms from now). */
export type Shut = { warn: number; up: number };

/** The step's own train: its light comes on this long after it is sent, and no other may close the crossing before FREE (ms). */
export const LEAD = 5000, FREE = 75000;
/** A train that is due does as well, when its light comes later than this (ms): the step has to see it come on. */
const SEEN = 4000;

/** With the crossing open: what the step can go by now. */
export function trainNow(next: readonly Shut[]): 'our own' | 'one that was due' | null {
    const n = next[0]?.warn ?? Infinity;
    return n > FREE ? 'our own' : n > SEEN ? 'one that was due' : null;
}

/** How long a step begun at `at` waits for a light to come on (ms). */
export function waitAt(next: readonly Shut[], at: number): number {
    let t = at;
    // closed, or too soon to be seen: when it is open again
    for (const c of next) if (t > c.warn - SEEN && t < c.up + BARRIER_UP) t = c.up + BARRIER_UP;
    const n = (next.find((c) => c.warn > t)?.warn ?? Infinity) - t;
    return t - at + (n > FREE ? LEAD : n);
}

/** What going before the last moment costs (ms): the page that goes there and back, and what else is done beside the step only at the end. */
export const EARLY = 12000;

/** Is now the best of the moments for it: this one, those `later` (ms from now, a guess) and `end`, after all other steps? */
export function goNow(next: readonly Shut[], later: readonly number[], end: number): boolean {
    const now = waitAt(next, 0) + EARLY;
    return now < waitAt(next, end) && later.every((t) => now <= waitAt(next, t) + EARLY);
}
