// Who we are: POST /api/join gives a signed join token for `hello` (packages/protocol/src/accounts.ts),
// and a session cookie on the first visit, so a reload or a new day is the same player. Without
// accounts (`pnpm dev` with no JOIN_KEY, or a server that has none yet) the game joins as before,
// with the name we type.
import { JOIN_PATH, type JoinReply } from '@elmhood/protocol';

export type Joined =
    /** a token to say hello with, and the name it carries */
    | { kind: 'token'; token: string; name: string; pid: string }
    /** no accounts here: say hello with the name */
    | { kind: 'off' }
    /** refused (a name the rules don't allow, a ban): show `error`, don't retry by itself */
    | { kind: 'refused'; error: string }
    /** the network or the database: try again later */
    | { kind: 'later'; error: string };

/** Asks for a join token. `name`: the name typed in the join form (left out on a reconnect: the
 *  cookie says who we are). */
export async function fetchJoin(name?: string): Promise<Joined> {
    let r: Response;
    try {
        r = await fetch(JOIN_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(name === undefined ? {} : { name }),
            credentials: 'same-origin',
        });
    } catch (e) {
        return { kind: 'later', error: (e as Error).message };
    }
    let body: Partial<JoinReply> & { error?: string } = {};
    try { body = await r.json(); } catch { /* not JSON: an old server, or a page instead */ }
    if (r.ok && typeof body.token === 'string') return { kind: 'token', token: body.token, name: body.name ?? '', pid: body.pid ?? '' };
    // accounts not set up (`{ off: true }`), or no /api here at all (a static preview)
    if (r.status === 404 || r.status === 405 || (r.ok && !body.token)) return { kind: 'off' };
    if (r.status === 400 || r.status === 403 || r.status === 409) return { kind: 'refused', error: body.error ?? `HTTP ${r.status}` };
    return { kind: 'later', error: body.error ?? `HTTP ${r.status}` };
}
