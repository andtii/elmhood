// What the /api handlers for members do alike: who asks (the session cookie), and the refusals of one
// who isn't signed in, a guest or a banned player; and reading a small JSON body. Used by the friends,
// the groups, the dots, the reports and the graffiti wall. Not exported from index.ts (the page has no use for it).
import { bannedText, cookieValue, isBanned, SESSION_COOKIE, type PlayerRow, type PlayerStore } from './accounts.ts';
import { jsonReply, notOurs } from './api.ts';
import { sha256Hex } from './jointoken.ts';
import { GUEST_CODE } from './members.ts';

export const refusal = (status: number, error: string, code?: string): Response => jsonReply({ error, ...(code ? { code } : {}) }, status);

/** The player behind a request's session cookie (null: nobody), and the session's hash, to count its calls by. */
export async function whoAsks(req: Request, players: Pick<PlayerStore, 'bySession'>): Promise<{ p: PlayerRow | null; hash: string }> {
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    return { p: secret ? await players.bySession(hash) : null, hash };
}

/** The member who asks, or why not. `guest`: what a guest is told. A change must come from our own page. */
export async function memberOf(req: Request, players: Pick<PlayerStore, 'bySession'>, guest: string, sec: number, contact?: string): Promise<{ p: PlayerRow; hash: string } | Response> {
    if (req.method === 'POST') {
        const bad = notOurs(req);
        if (bad) return bad;
    }
    const { p, hash } = await whoAsks(req, players);
    if (!p) return refusal(401, 'Inte inloggad. Ladda om sidan.', 'signin');
    if (p.kind !== 'account') return refusal(403, guest, GUEST_CODE);
    if (isBanned(p, sec)) return refusal(403, bannedText(p, contact));
    return { p, hash };
}

export const BROKEN = () => refusal(400, 'Trasig förfrågan.');

/** The body as an object of `T`'s fields, none of them checked, or the refusal: at most `most` characters. */
export async function bodyOf<T>(req: Request, most: number): Promise<Partial<Record<keyof T, unknown>> | Response> {
    const raw = await req.text();
    if (raw.length > most) return refusal(413, 'För stor.');
    try {
        const b = JSON.parse(raw) as unknown;
        return b && typeof b === 'object' && !Array.isArray(b) ? b as Partial<Record<keyof T, unknown>> : BROKEN();
    } catch { return BROKEN(); }
}
