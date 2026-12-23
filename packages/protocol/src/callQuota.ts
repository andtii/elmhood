// How many calls the game server has made today to the sources outside that give us so many a day: Trafiklab's
// realtime feeds (busQuota.ts) and the planes' (planeFeeds.ts). Counted by feed and Swedish day; a call that fails counts too.
// What each may use of it is its own business.
//
// The day's counts outlive the server: they go out with every /buses and /planes reply (QUOTA_HEADER), the Worker keeps the
// last in its Durable Object and hands them back to a server that has just started (after a deploy, or waking from sleep:
// callQuotaKeep.ts), which takes the larger of its own and those.
//
// Pure, compiled by the Velt server too: plain numbers and strings only.
import { swedishDay } from './civil.ts';

/** The response header the day's counts go out in (JSON of a CallQuota; named when only the buses had any). */
export const QUOTA_HEADER = 'x-bus-quota';

/** Calls made to one feed. */
export type FeedCalls = { feed: string; n: number };
/** One Swedish day's calls so far. */
export type CallQuota = { day: string; calls: FeedCalls[] };

export function newQuota(t: number): CallQuota {
    return { day: swedishDay(t), calls: [] };
}

/** Starts the counts anew at Swedish midnight. */
export function rollQuota(q: CallQuota, t: number) {
    const day = swedishDay(t);
    if (day != q.day) {
        q.day = day;
        q.calls = [];
    }
}

/** How many calls `feed` has had today. */
export function callsTo(q: CallQuota, feed: string, t: number): number {
    rollQuota(q, t);
    for (let i = 0; i < q.calls.length; i++) {
        if (q.calls[i].feed == feed) {
            return q.calls[i].n;
        }
    }
    return 0;
}

/** Sets them, or adds the feed. */
function setCalls(q: CallQuota, feed: string, n: number) {
    for (let i = 0; i < q.calls.length; i++) {
        if (q.calls[i].feed == feed) {
            q.calls[i].n = n;
            return;
        }
    }
    q.calls.push({ feed, n });
}

/** Counts one call to `feed` (made, or tried: a failed one counts too). */
export function spendCall(q: CallQuota, feed: string, t: number) {
    const had = callsTo(q, feed, t);
    setCalls(q, feed, had + 1);
}

/** Takes counts a server before this one kept (the Worker hands them back): the larger of each, if they are today's. */
export function mergeQuota(q: CallQuota, saved: CallQuota, t: number) {
    rollQuota(q, t);
    if (saved.day != q.day) {
        return;
    }
    for (let i = 0; i < saved.calls.length; i++) {
        const feed = saved.calls[i].feed, n = Math.floor(saved.calls[i].n), had = callsTo(q, feed, t);
        if (n > had) {
            setCalls(q, feed, n);
        }
    }
}
