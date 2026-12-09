// POST /api/join: who is playing. Gives the page a short-lived join token for `hello` (jointoken.ts),
// creating a guest (and its session cookie) on the first visit. Shared by the Worker (D1 store,
// deploy/cloudflare/src/players.ts) and the dev middleware (apps/client/vite.config.ts, a JSON file).
// Design: docs/design/accounts-and-profiles.md, sections 5 and 8.

import { checkName, type Blocklist } from './names.ts';
import { newPid, newSecret, sha256Hex, signJoinToken, TOKEN_SECONDS, type JoinClaims, type PlayerKind } from './jointoken.ts';

export const JOIN_PATH = '/api/join';
/** The session cookie: an opaque random value; the store keeps only its sha256. */
export const SESSION_COOKIE = 'eh_s';
const COOKIE_SECONDS = 365 * 24 * 3600;

/** POST /api/join body: the name the player typed (left out: keep the one they have). */
export type JoinRequest = { name?: string };
/** POST /api/join reply. `name` is the name the token carries (tidied by the name rules). */
export type JoinReply = { token: string; pid: string; name: string; kind: PlayerKind; exp: number };
/** Every refusal: `error` in Swedish, for the join form. */
export type JoinError = { error: string };

export type PlayerRow = {
    id: string;              // internal, never sent to other players
    pid: string;             // public id
    kind: PlayerKind;
    name: string;
    nameKey: string;
    bannedUntil: number | null; // unix s
};

/** Where players and sessions live: D1 in production, a JSON file in dev, memory in tests. */
export interface PlayerStore {
    /** the player behind a session (sha256 of its cookie), or null */
    bySession(sessionHash: string): Promise<PlayerRow | null>;
    /** a new player with its first session; `now` in unix s */
    create(p: PlayerRow, sessionHash: string, now: number): Promise<void>;
    /** a new display name */
    rename(id: string, name: string, nameKey: string, now: number): Promise<void>;
    /** the player and the session were used now (last_seen: idle guests are deleted after 90 days) */
    seen(id: string, sessionHash: string, now: number): Promise<void>;
    /** an account other than `exceptId` has this name key (guests may never take an account's name) */
    accountHasName(nameKey: string, exceptId: string): Promise<boolean>;
}

export type JoinConfig = {
    /** JOIN_KEY: signs the tokens */
    key: string;
    blocklist?: Blocklist;
    /** false when `ip` may not make another guest now (10 a minute) */
    allowNewGuest?: (ip: string) => Promise<boolean>;
    /** false when this session asks for tokens too often (30 a minute) */
    allowJoin?: (sessionHash: string) => Promise<boolean>;
};

const json = (body: JoinReply | JoinError, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});

/** The value of cookie `name` in a Cookie header, or null. */
export function cookieValue(header: string | null, name: string): string | null {
    for (const part of (header ?? '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null;
    }
    return null;
}

/**
 * The state-changing /api calls take only POST/PUT with a JSON body from our own pages: the
 * Origin must be the request's own host. With SameSite=Lax cookies that is enough against CSRF.
 */
export function sameOrigin(req: Request): boolean {
    const origin = req.headers.get('origin');
    if (!origin) return false;
    try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}

/** The whole of POST /api/join. `ip`: the caller's address (rate limit of new guests); `now` in ms. */
export async function handleJoin(req: Request, store: PlayerStore, cfg: JoinConfig, ip: string, now = Date.now()): Promise<Response> {
    if (req.method !== 'POST') return json({ error: 'Fel metod.' }, 405, { allow: 'POST' });
    if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'Fel innehållstyp.' }, 415);
    if (!sameOrigin(req)) return json({ error: 'Fel ursprung.' }, 403);
    const raw = await req.text();
    if (raw.length > 1024) return json({ error: 'För stor.' }, 413);
    let body: JoinRequest;
    try { body = (JSON.parse(raw || '{}') ?? {}) as JoinRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
    if (typeof body !== 'object') return json({ error: 'Trasig förfrågan.' }, 400);

    const sec = Math.floor(now / 1000);
    const wanted = body.name === undefined ? null : checkName(body.name, cfg.blocklist);
    if (wanted && !wanted.ok) return json({ error: wanted.error }, 400);

    let secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    let hash = secret ? await sha256Hex(secret) : '';
    let p = secret ? await store.bySession(hash) : null;
    let fresh = false;
    if (!p) {
        if (!wanted) return json({ error: 'Skriv ett namn.' }, 400);
        if (cfg.allowNewGuest && !(await cfg.allowNewGuest(ip))) return json({ error: 'För många nya spelare härifrån just nu. Försök igen om en minut.' }, 429);
        if (await store.accountHasName(wanted.key, '')) return json({ error: 'Det namnet tillhör ett konto. Välj ett annat.' }, 409);
        secret = newSecret();
        hash = await sha256Hex(secret);
        p = { id: newSecret().slice(0, 22), pid: newPid(), kind: 'guest', name: wanted.name, nameKey: wanted.key, bannedUntil: null };
        await store.create(p, hash, sec);
        fresh = true;
    } else {
        if (cfg.allowJoin && !(await cfg.allowJoin(hash))) return json({ error: 'För många inloggningar. Vänta en stund.' }, 429);
        if (p.bannedUntil != null && p.bannedUntil > sec) return json({ error: 'Du är avstängd från spelet just nu.' }, 403);
        if (wanted && wanted.name !== p.name) {
            if (wanted.key !== p.nameKey && (await store.accountHasName(wanted.key, p.id))) return json({ error: 'Det namnet tillhör ett konto. Välj ett annat.' }, 409);
            await store.rename(p.id, wanted.name, wanted.key, sec);
            p = { ...p, name: wanted.name, nameKey: wanted.key };
        }
        await store.seen(p.id, hash, sec);
    }
    const claims: JoinClaims = { v: 1, pid: p.pid, kind: p.kind, name: p.name, exp: sec + TOKEN_SECONDS };
    const token = await signJoinToken(claims, cfg.key);
    const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
    // sent every time, so the year counts from the last visit
    const cookie = `${SESSION_COOKIE}=${secret}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${COOKIE_SECONDS}`;
    return json({ token, pid: p.pid, name: p.name, kind: p.kind, exp: claims.exp }, fresh ? 201 : 200, { 'set-cookie': cookie });
}

/** Players and sessions in memory (tests; the dev middleware saves `rows` to a file). */
export function memoryPlayerStore(rows: { players: (PlayerRow & { created: number; lastSeen: number })[]; sessions: { hash: string; id: string; lastSeen: number }[] } = { players: [], sessions: [] }) {
    const store: PlayerStore & { rows: typeof rows } = {
        rows,
        bySession: async (hash) => {
            const s = rows.sessions.find((x) => x.hash === hash);
            const p = s && rows.players.find((x) => x.id === s.id);
            return p ? { id: p.id, pid: p.pid, kind: p.kind, name: p.name, nameKey: p.nameKey, bannedUntil: p.bannedUntil } : null;
        },
        create: async (p, hash, now) => {
            rows.players.push({ ...p, created: now, lastSeen: now });
            rows.sessions.push({ hash, id: p.id, lastSeen: now });
        },
        rename: async (id, name, nameKey) => {
            const p = rows.players.find((x) => x.id === id);
            if (p) { p.name = name; p.nameKey = nameKey; }
        },
        seen: async (id, hash, now) => {
            const p = rows.players.find((x) => x.id === id);
            if (p) p.lastSeen = now;
            const s = rows.sessions.find((x) => x.hash === hash);
            if (s) s.lastSeen = now;
        },
        accountHasName: async (key, exceptId) => rows.players.some((x) => x.kind === 'account' && x.nameKey === key && x.id !== exceptId),
    };
    return store;
}
