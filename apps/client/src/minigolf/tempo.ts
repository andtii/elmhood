// A putt played back (pure, tested): in the ball's own time, which runs slower through the moments a hole's
// look asks for (`slow`). The putt itself is never changed: every page works out the same one, and those who
// want less motion see it straight through.
import { pathAt, type Putt, type Sample, type Shot, type ShotEvent } from './sim.ts';

/** From `after` s past event `on` (a switch's id, or an event's kind), `for` s of the ball's time at `rate` of its speed. */
export type Slow = { on: string; after?: number; for: number; rate: number };

/** An event answers to its kind and, for a switch, its id. */
export const is = (e: ShotEvent, name: string) => (e.k === 'on' ? e.id === name : e.k === name);

const STEP = 1 / 60, EASE = 0.12;

/** The seconds a putt has rolled `real` seconds after it was hit. It may still be being worked out: then it is known as far as the putt is. */
export function tempo(shot: Shot, slow: readonly Slow[] = []): (real: number) => number {
    if (!slow.length) return (real) => real;
    // what is still to come may slow the putt down from this long before it
    const early = Math.min(0, ...slow.map((w) => w.after ?? 0));
    /** when each sixtieth of the putt is shown */
    const at = [0];
    let slowed = false;
    const grow = () => {
        const known = shot.time < Infinity ? shot.time + STEP : shot.path[shot.path.length - 1]!.t + early;
        if (at.length * STEP >= known) return;
        const parts = slow.flatMap((w) => { const e = shot.events.find((q) => is(q, w.on)); return e ? [{ a: e.t + (w.after ?? 0), b: e.t + (w.after ?? 0) + w.for, rate: w.rate }] : []; });
        slowed = parts.length > 0;
        const rate = (t: number) => parts.reduce((r, p) => {
            const k = Math.max(0, Math.min(1, (t - p.a) / EASE, (p.b - t) / EASE));
            return Math.min(r, 1 + (p.rate - 1) * k);
        }, 1);
        while (at.length * STEP < known) at.push(at[at.length - 1]! + STEP / rate((at.length - 0.5) * STEP));
    };
    return (real) => {
        if (real <= 0) return 0;
        grow();
        if (!slowed) return real;
        let lo = 0, hi = at.length - 1;
        if (real >= at[hi]!) return hi * STEP + real - at[hi]!;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at[mid]! <= real) lo = mid; else hi = mid; }
        return (lo + (real - at[lo]!) / (at[hi]! - at[lo]!)) * STEP;
    };
}

export type Playing = {
    shot: Shot;
    /** `each` for every event passed since the last call; where the ball is `ms` (performance.now), how long it has rolled, whether it is over. */
    step(ms: number, each: (e: ShotEvent) => void): { ball: Sample; since: number; done: boolean };
};
/** How far ahead of what is shown a putt is worked out at the least (s of it), and how long a picture may take over more than that (ms). */
const AHEAD = 0.05, SPARE = 1;
/** Plays the putt `p`, hit at `start` (performance.now), each event once; what is left of it to work out is done meanwhile, a little a picture.
 *  `stay`: it isn't over until so many seconds after the ball is in the cup (what happens there is still going on). */
export function playing(p: Putt, start: number, slow: readonly Slow[] = [], stay = 0): Playing {
    const { shot } = p, at = tempo(shot, slow), lead = AHEAD - Math.min(0, ...slow.map((w) => w.after ?? 0));
    let next = 0, left = true;
    const work = (real: number) => {
        // (the ball's time never runs faster than the clock's)
        while (left && shot.path[shot.path.length - 1]!.t < real + lead) left = p.more();
        for (const from = performance.now(); left && performance.now() - from < SPARE;) left = p.more();
    };
    return {
        shot,
        step(ms, each) {
            if (left) work((ms - start) / 1000);
            const since = at((ms - start) / 1000);
            while (next < shot.events.length && shot.events[next]!.t <= since) each(shot.events[next++]!);
            return { ball: pathAt(shot, since), since, done: since >= shot.time + (shot.holed ? stay : 0) };
        },
    };
}
