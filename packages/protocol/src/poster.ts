// Who puts a note up on Idéväggen (notes.ts), found by the session cookie: the Worker (on elmhood.com,
// for its Durable Object, which has no D1) and the dev middleware ask the same way.

import { bannedText, cookieValue, isBanned, SESSION_COOKIE, type PlayerStore } from './accounts.ts';
import { sha256Hex } from './jointoken.ts';
import type { Poster } from './notes.ts';

/** The player behind a request's session cookie as a note's poster, or null for nobody. */
export async function findPoster(cookie: string | null, players: Pick<PlayerStore, 'bySession'>, sec: number, contact = ''): Promise<Poster | null> {
    const secret = cookieValue(cookie, SESSION_COOKIE);
    const p = secret ? await players.bySession(await sha256Hex(secret)) : null;
    if (!p) return null;
    return { pid: p.pid, name: p.name, kind: p.kind === 'account' ? 'account' : 'guest', ...(isBanned(p, sec) ? { banned: bannedText(p, contact) } : {}) };
}
