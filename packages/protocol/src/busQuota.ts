// How many calls the game server may make to Trafiklab's realtime feeds (GTFS Regional, one key for
// every operator: a Bronze key allows 30 000 a month). Each operator's feed is read only while somebody
// near one of its towns asks for it (`?op=`); together they make at most QUOTA_DAY calls in a Swedish
// day, Skånetrafiken's at most QUOTA_SKANE of them, so Länstrafiken Kronoberg's (Älmhult's) never
// gets fewer than QUOTA_DAY - QUOTA_SKANE and all of it on a day nobody is near the Skåne towns. At
// the cap that operator's buses run on the timetable until midnight. The counting is callQuota.ts's.
//
// Pure, compiled by the Velt server too: plain numbers and strings only.
import { callsTo, type CallQuota } from './callQuota.ts';

/** The operators whose live feeds the server reads (Trafiklab's names). */
export const BUS_OPERATORS: string[] = ['krono', 'skane'];
/** Calls in a Swedish day for all operators together (30 000 / 31, a little under). */
export const QUOTA_DAY = 960;
/** Of those, at most this many for Skånetrafiken's feed. */
export const QUOTA_SKANE = 260;

/** The operator a /buses request asks for: 'skane' only when it says so; anything else is krono's. */
export function busOp(asked: string): string {
    return asked == 'skane' ? 'skane' : 'krono';
}

/** Whether one more call to `op`'s feed is within the day's quota. */
export function mayCall(q: CallQuota, op: string, t: number): boolean {
    const krono = callsTo(q, 'krono', t), skane = callsTo(q, 'skane', t);
    if (krono + skane >= QUOTA_DAY) {
        return false;
    }
    return op != 'skane' || skane < QUOTA_SKANE;
}
