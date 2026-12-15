// A train that is under way doesn't vanish because an answer lacks it: the trains may come from another
// source (the sample gives way to the real ones), or the server may have just started. Its last plan is
// driven on for a while, for everybody who sees it, so nobody is put off a train that goes on, and no
// rider sits in the air before the others. It is gone at once only when it is cancelled, or when its set
// or its number is there as another train. Pure; carPose.ts runs it whenever the plans are made anew.
import { runs, type TrainCall } from '@elmhood/protocol';
import type { Plan } from './plan.ts';

/** This long (ms) a train goes on that nobody tells of any more. */
export const GOES_ON = 60000;

const underWay = (p: Plan, t: number) => t >= p.t0 && t <= p.t1;

/**
 * `plans` (made from `calls`) with those of `before` that were under way at `t` and are missing, or have
 * lost their cars or ended early by a new time. `gone` holds since when, per train, between calls.
 */
export function carryOn(before: readonly Plan[], plans: Plan[], calls: readonly TrainCall[], gone: Map<string, number>, t: number): Plan[] {
    const now = new Map(plans.map((p) => [p.call.id, p])), cancelled = new Set(calls.filter((c) => !runs(c)).map((c) => c.id));
    const out = new Map(now), kept = new Set<string>();
    for (const p of before) {
        const id = p.call.id, n = now.get(id);
        if (!underWay(p, t) || !p.cars.length || cancelled.has(id) || (n?.cars.length && t <= n.t1)) continue;
        // a made-up one that gave way to a real one is gone when it was told to be (goneFrom)
        if (n?.call.kind === 'freight') continue;
        // the same set (it turned back), or the same train from another source, is there instead
        if (plans.some((q) => q.call.id !== id && underWay(q, t) && (q.set === p.set || q.call.ident === p.call.ident))) continue;
        const since = gone.get(id) ?? t;
        if (t - since >= GOES_ON) continue;
        gone.set(id, since); kept.add(id);
        out.set(id, p);
    }
    for (const id of gone.keys()) if (!kept.has(id)) gone.delete(id);
    return [...out.values()];
}
