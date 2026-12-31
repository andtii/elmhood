// POST /api/join: who is playing. Gives the page a short-lived join token for `hello` (jointoken.ts),
// creating a guest (and its session cookie) on the first visit. Shared by the Worker (D1 store,
// deploy/cloudflare/src/players.ts) and the dev middleware (apps/client/vite.config.ts, a JSON file).
// Design: docs/design/accounts-and-profiles.md, sections 5 and 8.

import { jsonReply, notOurs } from './api.ts';
import { checkName, type Blocklist } from './names.ts';
import { DEFAULT_LOOK, decodeLook, encodeLook, randomLook, seededRandom, wornLook } from './look.ts';
import { GUEST_CODE, LOOK_MEMBERS } from './members.ts';
import { hmacText, newPid, newSecret, sha256Hex, signJoinToken, TOKEN_SECONDS, type JoinClaims, type PlayerKind } from './jointoken.ts';

export const JOIN_PATH = '/api/join';
export const PROFILE_PATH = '/api/profile';
/** The session cookie: an opaque random value; the store keeps only its sha256. */
export const SESSION_COOKIE = 'eh_s';
const COOKIE_SECONDS = 365 * 24 * 3600;

/** POST /api/join body: the name the player typed (left out: keep the one they have), and the look
 *  code of the figure this device has, which becomes the profile's look if it has none yet (a
 *  player from before profiles keeps their figure). */
export type JoinRequest = { name?: string; look?: string };
/** PUT /api/profile body: a new name and/or look (code). */
export type ProfileRequest = { name?: string; look?: string };
/** The reply to both: a fresh token, and the profile it carries (`name` tidied by the name rules,
 *  `look` a look code, '' if none). */
export type JoinReply = { token: string; pid: string; name: string; look: string; kind: PlayerKind; exp: number };
/** Every refusal: `error` in Swedish, for the join form. */
/** `code: 'guest'`: only members may do that here (members.ts) */
export type JoinError = { error: string; code?: typeof GUEST_CODE };

export type PlayerRow = {
    id: string;              // internal, never sent to other players
    pid: string;             // public id
    kind: PlayerKind;
    name: string;
    nameKey: string;
    look: string;            // look code (look.ts), '' if none yet
    bannedUntil: number | null; // unix s
    bannedWhy: string;       // the player gets to read it
    bannedBy: string;        // pid of the moderator
    role: Role;
    nameRefused: string;     // key of a name a moderator took away
    owner: boolean;          // the game's owner: an admin nobody can act on (set-admin.sh --owner)
    ownPet: string;          // the animal only they may have along (look.ts, GIVEN_PETS; set-pet.sh), or ''
};

/** What an account may do beyond playing (admin.ts). */
export type Role = '' | 'moderator' | 'admin';

/** A player like any other. */
export const PLAIN = { bannedUntil: null, bannedWhy: '', bannedBy: '', role: '' as Role, nameRefused: '', owner: false, ownPet: '' };

export const isBanned = (p: PlayerRow, sec: number) => (p.bannedUntil ?? 0) > sec;

/** What a banned player gets to read: until when, why, and whom to ask. */
export function bannedText(p: PlayerRow, contact = ''): string {
    const until = p.bannedUntil! > 7e9 ? '' : ` till ${new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(p.bannedUntil! * 1000)}`;
    return `Du är avstängd från spelet${until}.${p.bannedWhy ? ` Orsak: ${p.bannedWhy}${/[.!?]$/.test(p.bannedWhy) ? '' : '.'}` : ''}${contact ? ` Tycker du att det är fel? Skriv till ${contact}.` : ''}`;
}

/** How long a banned player's address makes no new guests (s), at most: others may share it. */
const BAR_SECONDS = 24 * 3600;

/** New guests one address may make in a day (UTC). A school or a home shares one address, so it is
 *  roomy; it stops somebody making thousands of throwaway players. An account is never counted. */
export const GUEST_DAY_CAP = 100;
export const GUEST_DAY_FULL = 'Det har kommit väldigt många nya gäster härifrån i dag. Försök igen i morgon, eller logga in om du har ett konto.';

/** What is kept of a banned player's address: useless without the key. An IPv6 household has a /64. */
export function addressKey(key: string, ip: string): Promise<string> {
    let net = ip;
    if (ip.includes(':')) {
        const [head = '', tail] = ip.toLowerCase().split('::') as [string, string?];
        const a = head.split(':').filter(Boolean), b = (tail ?? '').split(':').filter(Boolean);
        const all = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
        net = all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
    }
    return hmacText(key, `address:${net}`);
}

/** Where players and sessions live: D1 in production, a JSON file in dev, memory in tests. */
export interface PlayerStore {
    /** the player behind a session (sha256 of its cookie), or null */
    bySession(sessionHash: string): Promise<PlayerRow | null>;
    /** a new player with its first session; `now` in unix s */
    create(p: PlayerRow, sessionHash: string, now: number): Promise<void>;
    /** a new display name */
    rename(id: string, name: string, nameKey: string, now: number): Promise<void>;
    /** a new look (a valid look code) */
    setLook(id: string, look: string, now: number): Promise<void>;
    /** the player and the session were used now (last_seen: idle guests are deleted after 90 days) */
    seen(id: string, sessionHash: string, now: number): Promise<void>;
    /** an account other than `exceptId` has this name key (guests may never take an account's name) */
    accountHasName(nameKey: string, exceptId: string): Promise<boolean>;
    /** keep out `what` (an address or a way to sign in, hashed) until then (unix s) */
    bar(what: string, until: number): Promise<void>;
    isBarred(what: string, now: number): Promise<boolean>;
}

export type JoinConfig = {
    /** where a banned player can ask about it */
    contact?: string;
    /** JOIN_KEY: signs the tokens */
    key: string;
    blocklist?: Blocklist;
    /** false when this address may not make another guest now (10 a minute). It is asked with the
     *  address's key (`addressKey`): an IPv6 household is one /64, not millions of addresses. */
    allowNewGuest?: (address: string) => Promise<boolean>;
    /** counts a new guest from this address (its key) today and says how many it has made today,
     *  this one too; more than `GUEST_DAY_CAP` are refused */
    newGuestToday?: (address: string, day: number) => Promise<number>;
    /** false when this session asks for tokens too often (30 a minute) */
    allowJoin?: (sessionHash: string) => Promise<boolean>;
    /** false when this session changes its profile too often */
    allowProfile?: (sessionHash: string) => Promise<boolean>;
    /** accounts can be made here, so the wardrobe is theirs: a guest wears the figure it was given (members.ts) */
    members?: boolean;
};

/** The figure a guest is given where the wardrobe is for members: steady for its public id. */
export const guestLook = (pid: string) => encodeLook(randomLook(seededRandom(pid)));

/** A look code as stored: the canonical code of a valid look (old 'k1' codes are rewritten), or null. */
export function cleanLookCode(code: unknown): string | null {
    if (typeof code !== 'string' || code.length > 16) return null;
    const l = decodeLook(code, true);
    return l ? encodeLook(l) : null;
}

const NAME_REFUSED = 'Det namnet går inte att ha. Välj ett annat.';
/** Nobody's cookie came along, and no name to make a guest with. */
export const NO_NAME = 'Skriv ett namn.';
const NAME_HAS_ACCOUNT = 'Det namnet tillhör ett konto. Är det ditt? Logga in. Annars välj ett annat.';

const json: (body: JoinReply | JoinError, status?: number, headers?: Record<string, string>) => Response = jsonReply;

/** The value of cookie `name` in a Cookie header, or null. */
export function cookieValue(header: string | null, name: string): string | null {
    for (const part of (header ?? '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null;
    }
    return null;
}

/** The whole of POST /api/join. `ip`: the caller's address (rate limit of new guests); `now` in ms. */
export async function handleJoin(req: Request, store: PlayerStore, cfg: JoinConfig, ip: string, now = Date.now()): Promise<Response> {
    if (req.method !== 'POST') return json({ error: 'Fel metod.' }, 405, { allow: 'POST' });
    const bad = notOurs(req);
    if (bad) return bad;
    const raw = await req.text();
    if (raw.length > 1024) return json({ error: 'För stor.' }, 413);
    let body: JoinRequest;
    try { body = (JSON.parse(raw || '{}') ?? {}) as JoinRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
    if (typeof body !== 'object') return json({ error: 'Trasig förfrågan.' }, 400);

    const sec = Math.floor(now / 1000);
    // (an animal that is given out is never a new player's; nor does a token say so: joinReply)
    const said = cleanLookCode(body.look), deviceLook = said && wornLook(said, '');

    let secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    let hash = secret ? await sha256Hex(secret) : '';
    let p = secret ? await store.bySession(hash) : null;
    // an account's name changes only in its profile (handleProfile): one sent here is nothing
    const wanted = body.name === undefined || p?.kind === 'account' ? null : checkName(body.name, cfg.blocklist);
    if (wanted && !wanted.ok) return json({ error: wanted.error }, 400);
    let fresh = false;
    if (!p) {
        if (!wanted) return json({ error: NO_NAME }, 400);
        const address = await addressKey(cfg.key, ip);
        if (cfg.allowNewGuest && !(await cfg.allowNewGuest(address))) return json({ error: 'För många nya spelare härifrån just nu. Försök igen om en minut.' }, 429);
        if (await store.isBarred(address, sec)) return json({ error: 'Någon härifrån är avstängd från spelet, så just nu går det inte att gå in som ny gäst. Har du ett konto kan du logga in.' }, 403);
        if (await store.accountHasName(wanted.key, '')) return json({ error: NAME_HAS_ACCOUNT }, 409);
        if (cfg.newGuestToday && (await cfg.newGuestToday(address, Math.floor(sec / 86400))) > GUEST_DAY_CAP) return json({ error: GUEST_DAY_FULL }, 429);
        secret = newSecret();
        hash = await sha256Hex(secret);
        const pid = newPid();
        p = { id: newSecret().slice(0, 22), pid, kind: 'guest', name: wanted.name, nameKey: wanted.key, look: cfg.members ? guestLook(pid) : deviceLook ?? '', ...PLAIN };
        await store.create(p, hash, sec);
        fresh = true;
    } else {
        if (cfg.allowJoin && !(await cfg.allowJoin(hash))) return json({ error: 'För många inloggningar. Vänta en stund.' }, 429);
        if (isBanned(p, sec)) {
            // (their game asks by itself as soon as they are out)
            await store.bar(await addressKey(cfg.key, ip), Math.min(p.bannedUntil!, sec + BAR_SECONDS));
            return json({ error: bannedText(p, cfg.contact) }, 403);
        }
        if (wanted && wanted.key === p.nameRefused) return json({ error: NAME_REFUSED }, 400);
        if (wanted && wanted.name !== p.name) {
            if (wanted.key !== p.nameKey && (await store.accountHasName(wanted.key, p.id))) return json({ error: 'Det namnet tillhör ett konto. Välj ett annat.' }, 409);
            await store.rename(p.id, wanted.name, wanted.key, sec);
            p = { ...p, name: wanted.name, nameKey: wanted.key };
        }
        // someone made an account with the name this guest had: it's the account's now
        if (p.kind === 'guest' && (await store.accountHasName(p.nameKey, p.id))) return json({ error: NAME_HAS_ACCOUNT }, 409);
        // a profile from before looks were kept: this device's figure becomes the profile's
        // (where the wardrobe is for members, a guest without one is given one instead)
        const missing = !p.look ? (cfg.members && p.kind === 'guest' ? guestLook(p.pid) : deviceLook) : null;
        if (missing) {
            await store.setLook(p.id, missing, sec);
            p = { ...p, look: missing };
        }
        await store.seen(p.id, hash, sec);
    }
    return joinReply(req, p, secret!, cfg.key, sec, fresh ? 201 : 200);
}

/** Signed for a player who has no look yet, the figure their own page draws: with an empty one the game
 *  server takes the page's word for it (`whoFrom`, server.velt), an animal that is another's too. */
const BARE_LOOK = encodeLook(DEFAULT_LOOK);

/** A fresh token for `p`, and its session cookie. `extra`: more for the reply (signing in). */
export async function joinReply(req: Request, p: PlayerRow, secret: string, key: string, sec: number, status: number, extra: object = {}): Promise<Response> {
    const look = wornLook(p.look, p.ownPet);
    const claims: JoinClaims = { v: 1, pid: p.pid, kind: p.kind, name: p.name, look: look || BARE_LOOK, exp: sec + TOKEN_SECONDS };
    const token = await signJoinToken(claims, key);
    const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
    // sent every time, so the year counts from the last visit
    const cookie = `${SESSION_COOKIE}=${secret}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${COOKIE_SECONDS}`;
    return json({ token, pid: p.pid, name: p.name, look, kind: p.kind, exp: claims.exp, ...extra }, status, { 'set-cookie': cookie });
}

/**
 * PUT /api/profile: a new name and/or look for the player behind the session cookie. Returns a
 * fresh token with them, which the page sends to the game server (`look` message) so everyone
 * sees the change at once.
 */
export async function handleProfile(req: Request, store: PlayerStore, cfg: JoinConfig, now = Date.now()): Promise<Response> {
    if (req.method !== 'PUT') return json({ error: 'Fel metod.' }, 405, { allow: 'PUT' });
    const bad = notOurs(req);
    if (bad) return bad;
    const raw = await req.text();
    if (raw.length > 1024) return json({ error: 'För stor.' }, 413);
    let body: ProfileRequest;
    try { body = (JSON.parse(raw || '{}') ?? {}) as ProfileRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
    if (typeof body !== 'object') return json({ error: 'Trasig förfrågan.' }, 400);
    const sec = Math.floor(now / 1000);
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    let p = secret ? await store.bySession(hash) : null;
    if (!p) return json({ error: 'Inte inloggad. Ladda om sidan.' }, 401);
    if (isBanned(p, sec)) return json({ error: bannedText(p, cfg.contact) }, 403);
    if (cfg.allowProfile && !(await cfg.allowProfile(hash))) return json({ error: 'För många ändringar. Vänta en stund.' }, 429);
    const wanted = body.name === undefined ? null : checkName(body.name, cfg.blocklist);
    if (wanted && !wanted.ok) return json({ error: wanted.error }, 400);
    const said = body.look === undefined ? null : cleanLookCode(body.look), look = said && wornLook(said, p.ownPet);
    if (body.look !== undefined && !look) return json({ error: 'Okänd figur.' }, 400);
    if (look && look !== p.look && cfg.members && p.kind !== 'account') return json({ error: LOOK_MEMBERS, code: GUEST_CODE }, 403);
    if (wanted && wanted.key === p.nameRefused) return json({ error: NAME_REFUSED }, 400);
    if (wanted && wanted.name !== p.name) {
        if (wanted.key !== p.nameKey && (await store.accountHasName(wanted.key, p.id))) return json({ error: 'Det namnet tillhör ett konto. Välj ett annat.' }, 409);
        await store.rename(p.id, wanted.name, wanted.key, sec);
        p = { ...p, name: wanted.name, nameKey: wanted.key };
    }
    if (look && look !== p.look) {
        await store.setLook(p.id, look, sec);
        p = { ...p, look };
    }
    await store.seen(p.id, hash, sec);
    return joinReply(req, p, secret!, cfg.key, sec, 200);
}

type MemoryPlayers = {
    players: (PlayerRow & { created: number; lastSeen: number })[];
    sessions: { hash: string; id: string; created?: number; lastSeen: number; via?: string }[];
    barred?: Record<string, number>;
};
/** A kept row as a player (a dev file may be from before it had all its fields). */
export const memoryPlayer = (p: PlayerRow): PlayerRow => ({
    id: p.id, pid: p.pid, kind: p.kind, name: p.name, nameKey: p.nameKey, look: p.look ?? '', bannedUntil: p.bannedUntil,
    bannedWhy: p.bannedWhy ?? '', bannedBy: p.bannedBy ?? '', role: p.role ?? '', nameRefused: p.nameRefused ?? '', owner: p.owner ?? false, ownPet: p.ownPet ?? '',
});

/** Players and sessions in memory (tests; the dev middleware saves `rows` to a file). */
export function memoryPlayerStore(rows: MemoryPlayers = { players: [], sessions: [] }) {
    const store: PlayerStore & { rows: typeof rows } = {
        rows,
        bySession: async (hash) => {
            const s = rows.sessions.find((x) => x.hash === hash);
            const p = s && rows.players.find((x) => x.id === s.id);
            return p ? memoryPlayer(p) : null;
        },
        create: async (p, hash, now) => {
            rows.players.push({ ...p, created: now, lastSeen: now });
            rows.sessions.push({ hash, id: p.id, created: now, lastSeen: now });
        },
        rename: async (id, name, nameKey) => {
            const p = rows.players.find((x) => x.id === id);
            if (p) { p.name = name; p.nameKey = nameKey; }
        },
        setLook: async (id, look) => {
            const p = rows.players.find((x) => x.id === id);
            if (p) p.look = look;
        },
        seen: async (id, hash, now) => {
            const p = rows.players.find((x) => x.id === id);
            if (p) p.lastSeen = now;
            const s = rows.sessions.find((x) => x.hash === hash);
            if (s) s.lastSeen = now;
        },
        accountHasName: async (key, exceptId) => rows.players.some((x) => x.kind === 'account' && x.nameKey === key && x.id !== exceptId),
        bar: async (what, until) => { (rows.barred ??= {})[what] = Math.max(until, rows.barred[what] ?? 0); },
        isBarred: async (what, now) => (rows.barred?.[what] ?? 0) > now,
    };
    return store;
}
