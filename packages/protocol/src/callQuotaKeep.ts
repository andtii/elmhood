// The Worker's side of the day's quota of calls to the sources outside (callQuota.ts): it keeps the counts the
// game server sends out with every /buses and /planes reply, and hands them to a server that has just started
// (after a deploy, or waking from sleep), so neither resets the day. Pure but for its I/O, which the
// Worker passes in (deploy/cloudflare/src/worker.ts), tested on made-up I/O.
import { mergeQuota, type CallQuota, type FeedCalls } from './callQuota.ts';
import { swedishDay } from './civil.ts';
import type { KeeperIo } from './gameSave.ts';

/** The storage key the day's counts are kept under (named when only the buses had any). */
export const QUOTA_KEY = 'busQuota';

/** The counts in a header's or storage's text, or null when they aren't counts. */
export function quotaOf(text: string | null | undefined): CallQuota | null {
    if (!text || text.length > 600) return null;
    try {
        const q = JSON.parse(text) as { day?: unknown; calls?: unknown; krono?: unknown; skane?: unknown };
        if (!q || typeof q.day !== 'string' || !/^\d{8}$/.test(q.day)) return null;
        // (as a server from before the planes were counted sends them, and as they were kept then)
        const calls = Array.isArray(q.calls) ? q.calls as FeedCalls[] : [{ feed: 'krono', n: q.krono }, { feed: 'skane', n: q.skane }] as FeedCalls[];
        if (!calls.every((c) => c && typeof c.feed === 'string' && /^[a-z.]{1,20}$/.test(c.feed) && typeof c.n === 'number' && Number.isFinite(c.n) && c.n >= 0)) return null;
        return { day: q.day, calls: calls.map(({ feed, n }) => ({ feed, n })) };
    } catch {
        return null;
    }
}

/** Keeps the counts a reply carried, unless the kept ones are of the same day and as high. */
export async function keepQuota(io: Pick<KeeperIo, 'get' | 'put'>, header: string | null): Promise<void> {
    const q = quotaOf(header);
    if (!q) return;
    const kept = quotaOf(await io.get(QUOTA_KEY));
    if (kept?.day === q.day) {
        const had = JSON.stringify(kept), t = noon(q.day);
        mergeQuota(kept, q, t);
        if (JSON.stringify(kept) !== had) await io.put(QUOTA_KEY, JSON.stringify(kept));
    } else await io.put(QUOTA_KEY, JSON.stringify(q));
}
/** A moment in that Swedish day. */
const noon = (day: string) => Date.parse(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T11:00:00Z`);

/** Hands today's kept counts to a server that has just started. Whether it took them. */
export async function handQuota(io: Pick<KeeperIo, 'get' | 'order' | 'sign'>, now: number): Promise<boolean> {
    const q = quotaOf(await io.get(QUOTA_KEY));
    if (!q || q.day !== swedishDay(now)) return false;
    const text = JSON.stringify(q);
    const r = await io.order({ act: 'quota', sum: await io.sign(text) }, text);
    return !!r && r.status === 200;
}
