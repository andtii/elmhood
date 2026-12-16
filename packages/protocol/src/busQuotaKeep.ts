// The Worker's side of the day's quota of Trafiklab calls (busQuota.ts): it keeps the counts the
// game server sends out with every /buses reply, and hands them to a server that has just started
// (after a deploy, or waking from sleep), so neither resets the day. Pure but for its I/O, which the
// Worker passes in (deploy/cloudflare/src/worker.ts), tested on made-up I/O.
import type { BusQuota } from './busQuota.ts';
import { swedishDay } from './civil.ts';
import type { KeeperIo } from './gameSave.ts';

/** The storage key the day's counts are kept under. */
export const QUOTA_KEY = 'busQuota';

/** The counts in a header's or storage's text, or null when they aren't counts. */
export function quotaOf(text: string | null | undefined): BusQuota | null {
    if (!text || text.length > 200) return null;
    try {
        const q = JSON.parse(text) as BusQuota;
        const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
        return q && typeof q.day === 'string' && /^\d{8}$/.test(q.day) && ok(q.krono) && ok(q.skane) ? { day: q.day, krono: q.krono, skane: q.skane } : null;
    } catch {
        return null;
    }
}

/** Keeps the counts a /buses reply carried, unless the kept ones are of the same day and as high. */
export async function keepQuota(io: Pick<KeeperIo, 'get' | 'put'>, header: string | null): Promise<void> {
    const q = quotaOf(header);
    if (!q) return;
    const kept = quotaOf(await io.get(QUOTA_KEY));
    if (kept && kept.day === q.day && kept.krono >= q.krono && kept.skane >= q.skane) return;
    if (kept && kept.day === q.day) { q.krono = Math.max(q.krono, kept.krono); q.skane = Math.max(q.skane, kept.skane); }
    await io.put(QUOTA_KEY, JSON.stringify(q));
}

/** Hands today's kept counts to a server that has just started. Whether it took them. */
export async function handQuota(io: Pick<KeeperIo, 'get' | 'order' | 'sign'>, now: number): Promise<boolean> {
    const q = quotaOf(await io.get(QUOTA_KEY));
    if (!q || q.day !== swedishDay(now)) return false;
    const text = JSON.stringify(q);
    const r = await io.order({ act: 'quota', sum: await io.sign(text) }, text);
    return !!r && r.status === 200;
}
