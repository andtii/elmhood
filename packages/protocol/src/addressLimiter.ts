// How often one caller may do something: the rate limit of what anybody may send (the notes, the counted
// plays). In memory alone, nothing older than an hour: a restart forgets it, which is fine.

/** At most this many an hour; and, where set, a minute, and with at least so long between two (ms). */
export type AddressLimits = { perHour: number; perMinute?: number; minGapMs?: number };

/** The last hour's times per address (or player, where there are accounts). */
export class AddressLimiter {
    private seen = new Map<string, number[]>();
    private most: AddressLimits;
    constructor(most: AddressLimits) { this.most = most; }

    /** true if `who` may now (and counts it) */
    take(who: string, now: number): boolean {
        const { perHour, perMinute, minGapMs } = this.most;
        const list = (this.seen.get(who) ?? []).filter((t) => now - t < 3_600_000);
        this.seen.set(who, list);
        if (list.length >= perHour) return false;
        if (minGapMs !== undefined && list.length && now - list[list.length - 1]! < minGapMs) return false;
        if (perMinute !== undefined && list.filter((t) => now - t < 60_000).length >= perMinute) return false;
        list.push(now);
        if (this.seen.size > 5000) for (const k of [...this.seen.keys()].slice(0, 1000)) this.seen.delete(k);
        return true;
    }
}
