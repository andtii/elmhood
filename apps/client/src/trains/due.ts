// Until when a train is on the boards, and what they say of its time (pure, tested): one rule for the
// departure board (T), the waiting hall's monitors and the sign on the platform.
//
// A train is gone when Trafikverket says it is, not when its time has come: about one in six leaves
// Älmhult later than the last time anybody gave, and stands at the platform until then. The report
// comes about a minute after the train left.
import { lineArrAt, type TrainCall } from '@elmhood/protocol';

const MIN = 60_000;
/** A train stays up this long after it has gone (ms). */
export const AFTER = 30_000;
/** One that nobody reports stays up this long after its last known time. */
export const GIVE_UP = 30 * MIN;
/** Not reported this long after its time, it is late: by then we would have heard of it. So is one that its GPS (or that it
 *  isn't seen by it) says can't be here sooner than this long after its time, before anybody has given it a new one. */
export const OVERDUE = 3 * MIN;

/** `t`: its time in the timetable; `est`: the time it is expected, or went; `late`: past that, and not heard of. */
export type Due = { t: number; est: number; late: boolean };

/**
 * How train `c` stands on a board of departures ('dep') or arrivals ('arr') at `now`; null: not on
 * it. `reported`: the trains are Trafikverket's and fresh, so one that has gone has been reported;
 * else (the sample, or no word from the server) it goes by its time.
 */
export function due(c: TrainCall, which: 'dep' | 'arr', now: number, reported: boolean): Due | null {
    const t = c[which];
    if (!t) return null;
    const on = (est: number, gone: number, late = false) => (now > gone ? null : { t, est, late });
    if (c.canceled) return on(t, t + AFTER);
    if (c.pass) return on(lineArrAt(c), lineArrAt(c) + AFTER);
    const act = which === 'dep' ? c.depAct : c.arrAct;
    if (act) return on(act, act + AFTER);
    // (it can't leave before it has come, and it has come if it has left)
    const est = which === 'dep' ? Math.max(c.depEst ?? t, c.arrAct ?? c.arrEst ?? 0) : c.depAct ?? c.arrEst ?? t;
    if (!reported || (which === 'arr' && c.depAct)) return on(est, est + AFTER);
    return on(est, est + GIVE_UP, now > est + OVERDUE || (c.arrGps ?? 0) >= est + OVERDUE);
}

/** Is it given a new time worth telling of? */
export const newTime = (d: Due) => d.est - d.t >= MIN;
