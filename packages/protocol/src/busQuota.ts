// How many calls the game server may make to Trafiklab's realtime feeds (GTFS Regional, one key for
// every operator: a Bronze key allows 30 000 a month). Each operator's feed is read only while somebody
// near one of its towns asks for it (`?op=`); together they make at most QUOTA_DAY calls in a Swedish
// day, Skånetrafiken's at most QUOTA_SKANE of them, so Länstrafiken Kronoberg's (Älmhult's) never
// gets fewer than QUOTA_DAY - QUOTA_SKANE and all of it on a day nobody is near the Skåne towns. A
// failed call counts too. At the cap that operator's buses run on the timetable until midnight.
//
// The day's counts outlive the server: they go out with every /buses reply (BUS_QUOTA_HEADER), the
// Worker keeps the last in its Durable Object and hands them back to a server that has just started
// (after a deploy, or waking from sleep), which takes the larger of its own and those.
//
// Pure, compiled by the Velt server too: plain numbers and strings only.
import { swedishDay } from './civil.ts';

/** The operators whose live feeds the server reads (Trafiklab's names). */
export const BUS_OPERATORS: string[] = ['krono', 'skane'];
/** Calls in a Swedish day for all operators together (30 000 / 31, a little under). */
export const QUOTA_DAY = 960;
/** Of those, at most this many for Skånetrafiken's feed. */
export const QUOTA_SKANE = 260;
/** The response header of /buses the day's counts go out in (JSON of a BusQuota). */
export const BUS_QUOTA_HEADER = 'x-bus-quota';

/** One Swedish day's calls so far, by operator. */
export type BusQuota = { day: string; krono: number; skane: number };

/** The operator a /buses request asks for: 'skane' only when it says so; anything else is krono's. */
export function busOp(asked: string): string {
    return asked == 'skane' ? 'skane' : 'krono';
}

/** A new day's counts. */
export function newQuota(t: number): BusQuota {
    return { day: swedishDay(t), krono: 0, skane: 0 };
}

/** Starts the counts anew at Swedish midnight. */
export function rollQuota(q: BusQuota, t: number) {
    const day = swedishDay(t);
    if (day != q.day) {
        q.day = day;
        q.krono = 0;
        q.skane = 0;
    }
}

/** Whether one more call to `op`'s feed is within the day's quota. */
export function mayCall(q: BusQuota, op: string, t: number): boolean {
    rollQuota(q, t);
    if (q.krono + q.skane >= QUOTA_DAY) {
        return false;
    }
    return op != 'skane' || q.skane < QUOTA_SKANE;
}

/** Counts one call to `op`'s feed (made, or tried: a failed one counts too). */
export function spendCall(q: BusQuota, op: string, t: number) {
    rollQuota(q, t);
    if (op == 'skane') {
        q.skane += 1;
    } else {
        q.krono += 1;
    }
}

/** Takes counts a server before this one kept (the Worker hands them back): the larger of each, if they are today's. */
export function mergeQuota(q: BusQuota, saved: BusQuota, t: number) {
    rollQuota(q, t);
    if (saved.day != q.day) {
        return;
    }
    q.krono = Math.max(q.krono, Math.floor(saved.krono));
    q.skane = Math.max(q.skane, Math.floor(saved.skane));
}
