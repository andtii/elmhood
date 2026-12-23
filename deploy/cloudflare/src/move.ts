// The town's Durable Object moves to the EU (README.md, "Where the town stands"). A Durable Object
// never moves, so the town is a new one, made in the EU jurisdiction, and what the old one keeps
// comes over to it once and whole before the new one answers anything.
//
// What the old object's storage holds (every key the Worker's code writes):
//   note:<id>        Idéväggen's notes with their take-down tokens (notes.ts)
//   score:<game>     the arcade's top lists (scores.ts)
//   games            the disc golf rounds being played, signed (gameSave.ts)
//   trains           the trains as they ran, signed (trainKeep.ts)
//   busQuota         the day's calls to the feeds (callQuotaKeep.ts)
//   events:state     the events board as last read from almhult.se (eventsFeed.ts)
//   events:robots    almhult.se's robots.txt as last read
//   events:pic:<id>  the events' pictures (each at most 120 kB)
//   wishes           the wishes board as last read from GitHub (wishes.ts)
//   keyFingerprint   what the RUNNING container was started with: it describes the old object's
//                    container, so it is not copied (the new object writes its own when it starts one)
// The copy takes every key but `keyFingerprint` and this file's own marks, so a key added later
// comes along too.

/** On the new object: the move is done (and from where, when, how many keys). */
export const MOVED_KEY = 'move:done';
/** On the old object: the town has moved away; it refuses writes and players, its container stopped. */
export const RETIRED_KEY = 'move:retired';
/** Keys that are not copied. */
const LEFT = new Set(['keyFingerprint', MOVED_KEY, RETIRED_KEY]);
/** Entries per page asked of the old object: values hold at most 128 KiB, so a page is at most 8 MiB
 *  (an RPC message may be 32 MiB). */
export const MOVE_PAGE = 64;

export interface Moved { from: string; at: number; keys: number }
export interface Retired { to: string; at: number }

/** As much of a Durable Object's storage as the move uses (DurableObjectStorage is one). */
export interface MoveStorage {
    get<T = unknown>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    list<T = unknown>(options: { startAfter?: string; limit?: number }): Promise<Map<string, T>>;
    transaction<T>(fn: (txn: { get<V = unknown>(key: string): Promise<V | undefined>; put<V>(key: string, value: V): Promise<void> }) => Promise<T>): Promise<T>;
}

/** The old object, by RPC. */
export interface MoveSource {
    /** stop taking writes and players, keep the rounds and the trains, stop the container */
    retire(to: string): Promise<void>;
    /** the next page of its storage after `after` (in key order) */
    movePage(after: string | null): Promise<{ entries: [string, unknown][]; more: boolean }>;
}

/** One page of this storage, for the new object (the old object's side of movePage). */
export async function pageOf(storage: MoveStorage, after: string | null): Promise<{ entries: [string, unknown][]; more: boolean }> {
    const page = await storage.list({ ...(after === null ? {} : { startAfter: after }), limit: MOVE_PAGE });
    return { entries: [...page.entries()], more: page.size === MOVE_PAGE };
}

/**
 * Brings everything over from `source`, once: 'done' when it was there before, else how many keys
 * came. Everything is read first and written in one transaction with the mark, so an old object that
 * fails part way leaves nothing here, and a second try (after a failure, or two requests at once on a
 * new isolate) never overwrites what is here: a key the new object has already is kept.
 */
export async function moveIn(storage: MoveStorage, source: MoveSource, from: string, to: string, now: number): Promise<number | 'done'> {
    if (await storage.get(MOVED_KEY)) return 'done';
    await source.retire(to);
    const all: [string, unknown][] = [];
    let after: string | null = null;
    for (;;) {
        const page = await source.movePage(after);
        all.push(...page.entries);
        if (!page.more || page.entries.length === 0) break;
        after = page.entries[page.entries.length - 1]![0];
    }
    return storage.transaction(async (txn) => {
        if (await txn.get(MOVED_KEY)) return 'done' as const;
        let n = 0;
        for (const [k, v] of all) {
            if (LEFT.has(k) || (await txn.get(k)) !== undefined) continue;
            await txn.put(k, v);
            n++;
        }
        await txn.put(MOVED_KEY, { from, at: now, keys: n } satisfies Moved);
        return n;
    });
}
