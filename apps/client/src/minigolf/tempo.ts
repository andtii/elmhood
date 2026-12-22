// A putt played back (pure, tested): in the ball's own time, which runs slower through the moments a hole's
// look asks for (`slow`). The putt itself is never changed: every page works out the same one, and those who
// want less motion see it straight through.
import { pathAt, type Sample, type Shot, type ShotEvent } from './sim.ts';

/** From `after` s past event `on` (a switch's id, or an event's kind), `for` s of the ball's time at `rate` of its speed. */
export type Slow = { on: string; after?: number; for: number; rate: number };

/** An event answers to its kind and, for a switch, its id. */
export const is = (e: ShotEvent, name: string) => (e.k === 'on' ? e.id === name : e.k === name);

const STEP = 1 / 60, EASE = 0.12;

/** The seconds a putt has rolled `real` seconds after it was hit. */
export function tempo(shot: Shot, slow: readonly Slow[] = []): (real: number) => number {
    const parts = slow.flatMap((w) => { const e = shot.events.find((q) => is(q, w.on)); return e ? [{ a: e.t + (w.after ?? 0), b: e.t + (w.after ?? 0) + w.for, rate: w.rate }] : []; });
    if (!parts.length) return (real) => real;
    const rate = (t: number) => parts.reduce((r, p) => {
        const k = Math.max(0, Math.min(1, (t - p.a) / EASE, (p.b - t) / EASE));
        return Math.min(r, 1 + (p.rate - 1) * k);
    }, 1);
    // when each sixtieth of the putt is shown
    const at = [0];
    for (let t = STEP; t < shot.time + STEP; t += STEP) at.push(at[at.length - 1]! + STEP / rate(t - STEP / 2));
    return (real) => {
        if (real <= 0) return 0;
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
/** Plays `shot`, hit at `start` (performance.now), each event once. */
export function playing(shot: Shot, start: number, slow?: readonly Slow[]): Playing {
    const at = tempo(shot, slow);
    let next = 0;
    return {
        shot,
        step(ms, each) {
            const since = at((ms - start) / 1000);
            while (next < shot.events.length && shot.events[next]!.t <= since) each(shot.events[next++]!);
            return { ball: pathAt(shot, since), since, done: since >= shot.time };
        },
    };
}
