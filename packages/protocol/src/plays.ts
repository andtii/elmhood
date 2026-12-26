// How many times each song has been played (AGENTS.md "Music player"): a count per song and nothing
// else. A page says "this song was played" once somebody has heard it for PLAY.listenS seconds, in
// the music player or on the radio (`from`); the count goes up by one. Nothing about who: no player
// id, no session, no cookie and no address is sent or kept. The caller's address is used only for
// the rate limit, in memory, and forgotten within the hour (addressLimiter.ts), as for the notes.
// Only staff see the counts (GET /api/admin/plays, admin.ts). Pure but for its store: the Worker's
// Durable Object storage on elmhood.com, a git-ignored file in dev.
import type { AddressLimiter } from './addressLimiter.ts';
import { jsonReply } from './api.ts';

export const PLAYS_PATH = '/plays';

export const PLAY = {
    /** a song counts as played once heard this long (s), or the whole of it when it is shorter */
    listenS: 30,
    /** songs counted at most: a junk id can't fill the storage */
    maxSongs: 2000,
    /** plays per address and minute, and per hour (many players may share one address) */
    perMinute: 12,
    perHour: 400,
};

export type PlayFrom = 'player' | 'radio';
/** A song's count: how many times in the music player, how many on the radio; first and last (ms). */
export type PlayCount = { song: string; player: number; radio: number; first: number; last: number };
/** POST /plays */
export type PlayPost = { song: string; from: PlayFrom };

export interface PlayStore {
    get(song: string): Promise<PlayCount | null>;
    put(c: PlayCount): Promise<void>;
    all(): Promise<PlayCount[]>;
    /** how many songs have a count */
    size(): Promise<number>;
}

/** A song's id as the radio's manifest has them ("rallarradion-08"). */
export const isSongId = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(s);

/** One more play of `song`. */
export function counted(old: PlayCount | null, song: string, from: PlayFrom, now: number): PlayCount {
    const c = old ?? { song, player: 0, radio: 0, first: now, last: now };
    return { ...c, [from]: c[from] + 1, last: now };
}

/** The counts, the most played first; equal counts by the song's id. */
export function ranked(all: PlayCount[]): PlayCount[] {
    return [...all].sort((a, b) => b.player + b.radio - (a.player + a.radio) || (a.song < b.song ? -1 : a.song > b.song ? 1 : 0));
}

/** POST /plays {song, from}: one more play. Nothing else is answered; the counts are staff's. */
export async function handlePlays(req: Request, store: PlayStore, limiter: AddressLimiter, who: string, now = Date.now()): Promise<Response> {
    if (req.method !== 'POST') return jsonReply({ error: 'Fel metod.' }, 405);
    const raw = await req.text();
    if (raw.length > 512) return jsonReply({ error: 'För stor.' }, 413);
    let b: Partial<PlayPost>;
    try { b = JSON.parse(raw) as Partial<PlayPost>; } catch { return jsonReply({ error: 'Trasig förfrågan.' }, 400); }
    if (!b || typeof b !== 'object' || !isSongId(b.song) || (b.from !== 'player' && b.from !== 'radio')) return jsonReply({ error: 'Vilken låt?' }, 400);
    if (!limiter.take(who, now)) return jsonReply({ ok: false }, 429);
    const old = await store.get(b.song);
    if (!old && await store.size() >= PLAY.maxSongs) return jsonReply({ ok: false }, 409);
    await store.put(counted(old, b.song, b.from, now));
    return jsonReply({ ok: true });
}

/** A store in memory, for the tests and the dev middleware (which writes it to a file). */
export function memoryPlayStore(rows: PlayCount[] = []): PlayStore & { rows: () => PlayCount[] } {
    const m = new Map(rows.map((r) => [r.song, r]));
    return {
        get: async (s) => m.get(s) ?? null,
        put: async (c) => { m.set(c.song, c); },
        all: async () => [...m.values()],
        size: async () => m.size,
        rows: () => [...m.values()],
    };
}
