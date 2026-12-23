// Who we are: POST /api/join gives a signed join token for `hello` (packages/protocol/src/accounts.ts),
// and a session cookie on the first visit, so a reload or a new day is the same player. Without
// accounts (`pnpm dev` with no JOIN_KEY, or a server that has none yet) the game joins as before,
// with the name we type.
import { JOIN_PATH, NO_NAME, type JoinReply } from '@elmhood/protocol';

export type Joined =
    /** a token to say hello with, and the profile it carries (`look`: a look code, '' if none) */
    | { kind: 'token'; token: string; name: string; pid: string; look: string }
    /** no accounts here: say hello with the name */
    | { kind: 'off' }
    /** refused (a name the rules don't allow, a ban): show `error`, don't retry by itself */
    | { kind: 'refused'; error: string }
    /** the network or the database: try again later */
    | { kind: 'later'; error: string };

/** An answer that takes longer (ms) never comes: a line that has died says nothing. */
const ANSWER_MS = 8000;

/** Sends a JSON request to /api and sorts the answer (also PUT /api/profile, profile.ts). */
export async function callApi(path: string, method: 'POST' | 'PUT', body: object): Promise<Joined> {
    let r: Response;
    try {
        r = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', signal: AbortSignal.timeout?.(ANSWER_MS) });
    } catch (e) {
        return { kind: 'later', error: (e as Error).message };
    }
    let b: Partial<JoinReply> & { error?: string } = {};
    try { b = await r.json(); } catch { /* not JSON: an old server, or a page instead */ }
    if (r.ok && typeof b.token === 'string') return { kind: 'token', token: b.token, name: b.name ?? '', pid: b.pid ?? '', look: b.look ?? '' };
    // accounts not set up (`{ off: true }`), or no /api here at all (a static preview)
    if (r.status === 404 || r.status === 405 || (r.ok && !b.token)) return { kind: 'off' };
    if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 409) return { kind: 'refused', error: b.error ?? `HTTP ${r.status}` };
    return { kind: 'later', error: b.error ?? `HTTP ${r.status}` };
}

/** Asks for a join token. `name`: the name typed in the join form (left out on a reconnect: the
 *  cookie says who we are). `look`: this device's look code, kept as the profile's look when the
 *  profile has none yet. */
export function fetchJoin(name?: string, look?: string): Promise<Joined> {
    return callApi(JOIN_PATH, 'POST', { ...(name === undefined ? {} : { name }), ...(look ? { look } : {}) });
}

/** A join token for somebody who plays already: whoever the cookie says. With no cookie (the browser dropped it) a
 *  guest goes on as a new one with the `name` they had, instead of being put out. */
export async function joinAgain(name: string, look?: string): Promise<Joined> {
    const j = await fetchJoin(undefined, look);
    return j.kind === 'refused' && j.error === NO_NAME && name ? fetchJoin(name, look) : j;
}
