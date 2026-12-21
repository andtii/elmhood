// Friends (docs/design/friends.md): asking, answering, removing and blocking between accounts, kept
// by the Worker in D1 (deploy/cloudflare/src/friends.ts) and in dev in a file (vite.config.ts
// `devFriends`). Pure but for its store, tested (friends.test.ts).
//
// The game server never asks D1. It learns whom a player may reach from a **pass**: the player's
// friends' public ids, signed by the Worker with JOIN_KEY (as a join token, with "friends:" before
// the body so neither passes for the other), which the page hands over after every change
// (`friends {pass}`). Invites go only to someone the pass names; a notice that a request waits
// only makes its receiver ask the Worker again, so a forged one shows nothing.
import { jsonReply, notOurs } from './api.ts';
import { base64url, hmacText, sha256Hex, type PlayerKind } from './jointoken.ts';
import { bannedText, cookieValue, isBanned, SESSION_COOKIE, type PlayerStore } from './accounts.ts';
import { BLOCKS_MOST } from './limits.ts';

export const FRIENDS_PATH = '/api/friends';

/** At most this many friends each. */
export const FRIENDS_MOST = 200;
/** At most this many requests sent an hour. */
export const ASKS_AN_HOUR = 20;
/** At most this many requests waiting for one player, from everybody. */
export const ASKS_WAITING = 50;
/** After a no, the same request can't be sent again for this long (s). */
export const ASK_AGAIN_S = 24 * 3600;
/** An unanswered request is forgotten after this long (s); so is a no. */
export const ASK_KEEP_S = 30 * 24 * 3600;
/** A pass is good for this long when it is handed over (s): the server keeps it for the connection. */
export const PASS_SECONDS = 600;

/** Somebody as another player may see them: never an address or anything else private. */
export type Person = { pid: string; name: string; look: string };
export type Friend = Person & { since: number };
/** A request: who asks whom, when (unix s). */
export type Asking = Person & { at: number };

/** GET /api/friends, and the answer to every change. `pass` for the game server. `muted`: whose
 *  voice this player doesn't play (a block mutes too, and isn't listed there). */
export type FriendsReply = { friends: Friend[]; incoming: Asking[]; outgoing: Asking[]; blocked: Person[]; muted: Person[]; pass: string };
/** guest: friends need an account; signin: no session. */
export type FriendsError = { error: string; code?: 'guest' | 'signin' };

/** ask: send a request (or accept theirs); answer: yes or no to one; remove: a friend or one's own
 *  request; block / unblock: a player (blocking ends the friendship and any request both ways);
 *  mute / unmute: their voice, on this player's pages only (docs/design/accounts-and-profiles.md 7.2). */
export type FriendAct = 'ask' | 'answer' | 'remove' | 'block' | 'unblock' | 'mute' | 'unmute';
export type FriendRequest = { act: FriendAct; pid: string; yes?: boolean };

/** A group as the pass names it: its id and its members' public ids (groups.ts). */
export type PassGroup = { id: number; members: string[] };
/** What the pass says: whose it is, their friends, their groups, and until when it may be handed over. */
export type FriendsPass = { pid: string; friends: string[]; groups?: PassGroup[]; exp: number };

export async function signFriendsPass(pid: string, friends: string[], key: string, nowSec: number, groups: PassGroup[] = []): Promise<string> {
    const body = base64url(new TextEncoder().encode(JSON.stringify({ pid, friends, groups, exp: nowSec + PASS_SECONDS })));
    return `${body}.${await hmacText(key, `friends:${body}`)}`;
}

/** Where friendships live: D1 in production, memory in the tests and in dev. Ids are public ids. */
export interface FriendStore {
    /** a player, or null */
    person(pid: string): Promise<(Person & { kind: PlayerKind }) | null>;
    friends(pid: string): Promise<Friend[]>;
    incoming(pid: string, sinceSec: number): Promise<Asking[]>;
    outgoing(pid: string, sinceSec: number): Promise<Asking[]>;
    blocked(pid: string): Promise<Person[]>;
    isFriend(a: string, b: string): Promise<boolean>;
    /** `who` blocks `whom` */
    blocks(who: string, whom: string): Promise<boolean>;
    /** requests `from` has sent since then */
    askedSince(from: string, sinceSec: number): Promise<number>;
    /** whether `from` has a request waiting at `to` since then */
    asking(from: string, to: string, sinceSec: number): Promise<boolean>;
    /** when `to` last said no to `from` (unix s), or 0 */
    refusedAt(from: string, to: string): Promise<number>;
    ask(from: string, to: string, at: number): Promise<void>;
    /** `to` says no to `from`: the request goes, the no is kept */
    refuse(from: string, to: string, at: number): Promise<void>;
    /** friends from now: every request between them goes */
    befriend(a: string, b: string, at: number): Promise<void>;
    /** no longer friends, no request either way */
    part(a: string, b: string): Promise<void>;
    /** `who` blocks `whom` (a mute of them becomes the block) */
    block(who: string, whom: string, at: number): Promise<void>;
    unblock(who: string, whom: string): Promise<void>;
    /** whose voice `pid` doesn't play, besides those it blocks */
    muted(pid: string): Promise<Person[]>;
    /** `who` mutes `whom`, unless it blocks them already */
    mute(who: string, whom: string, at: number): Promise<void>;
    unmute(who: string, whom: string): Promise<void>;
    /** how many `who` blocks and mutes */
    blockCount(who: string): Promise<number>;
}

const json: (body: FriendsReply | FriendsError, status?: number) => Response = jsonReply;

export type FriendsConfig = {
    /** JOIN_KEY: signs the pass */
    key: string;
    contact?: string;
    /** false when this session changes too much too fast (60 a minute) */
    allow?: (sessionHash: string) => Promise<boolean>;
    /** the player's groups for the pass (groups.ts `passGroups`) */
    groups?: (pid: string) => Promise<PassGroup[]>;
};

/** What a request may not do, in words for the player, or null. */
async function whyNot(store: FriendStore, me: string, act: FriendAct, them: string, sec: number): Promise<string | null> {
    if (them === me) return 'Det är du.';
    // taking one's own block or mute away needs nobody else: they may be gone
    if (act === 'unblock' || act === 'unmute') return null;
    const other = await store.person(them);
    if (!other) return 'Hittar inte den spelaren.';
    if (act === 'remove') return null;
    if (act === 'block' || act === 'mute') {
        if (act === 'mute' && await store.blocks(me, them)) return null;
        return (await store.blockCount(me)) >= BLOCKS_MOST ? `Du har redan blockerat eller tystat ${BLOCKS_MOST}.` : null;
    }
    if (other.kind !== 'account') return 'Hen har inget konto: vänner behöver konto.';
    if (act === 'answer') return (await store.asking(them, me, sec - ASK_KEEP_S)) ? null : 'Den förfrågan finns inte längre.';
    // ask
    if (await store.blocks(me, them)) return 'Du har blockerat hen.';
    if (await store.blocks(them, me)) return 'Det går inte att bli vän med hen.';
    if (await store.isFriend(me, them)) return 'Ni är redan vänner.';
    if ((await store.friends(me)).length >= FRIENDS_MOST) return `Du har redan ${FRIENDS_MOST} vänner.`;
    if ((await store.friends(them)).length >= FRIENDS_MOST) return 'Hen har redan så många vänner det går.';
    if (await store.asking(them, me, sec - ASK_KEEP_S)) return null;       // they asked first: a yes
    if (await store.asking(me, them, sec - ASK_KEEP_S)) return 'Du har redan frågat.';
    if ((await store.refusedAt(me, them)) > sec - ASK_AGAIN_S) return 'Hen sa nej nyss. Fråga igen i morgon.';
    if ((await store.askedSince(me, sec - 3600)) >= ASKS_AN_HOUR) return 'Du har frågat många nyss. Vänta en stund.';
    if ((await store.incoming(them, sec - ASK_KEEP_S)).length >= ASKS_WAITING) return 'Hen har för många förfrågningar just nu.';
    return null;
}

/** Does it. */
async function act(store: FriendStore, me: string, r: FriendRequest, sec: number) {
    const them = r.pid;
    switch (r.act) {
        case 'ask':
            if (await store.asking(them, me, sec - ASK_KEEP_S)) await store.befriend(me, them, sec);
            else await store.ask(me, them, sec);
            return;
        case 'answer':
            if (r.yes === true && !(await store.blocks(me, them)) && !(await store.blocks(them, me))) await store.befriend(me, them, sec);
            else await store.refuse(them, me, sec);
            return;
        case 'remove': return store.part(me, them);
        case 'block': return store.block(me, them, sec);
        case 'unblock': return store.unblock(me, them);
        case 'mute': return store.mute(me, them, sec);
        case 'unmute': return store.unmute(me, them);
    }
}

/** The list as its player sees it, with a fresh pass. */
export async function friendsReply(store: FriendStore, pid: string, key: string, sec: number, groups: PassGroup[] = []): Promise<FriendsReply> {
    const friends = await store.friends(pid);
    return {
        friends,
        incoming: await store.incoming(pid, sec - ASK_KEEP_S),
        outgoing: await store.outgoing(pid, sec - ASK_KEEP_S),
        blocked: await store.blocked(pid),
        muted: await store.muted(pid),
        pass: await signFriendsPass(pid, friends.map((f) => f.pid), key, sec, groups),
    };
}

const ACTS: readonly FriendAct[] = ['ask', 'answer', 'remove', 'block', 'unblock', 'mute', 'unmute'];

/** The whole of GET and POST /api/friends. `now` in ms. */
export async function handleFriends(req: Request, players: PlayerStore, store: FriendStore, cfg: FriendsConfig, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Fel metod.' }, 405);
    if (req.method === 'POST') {
        const bad = notOurs(req);
        if (bad) return bad;
    }
    const sec = Math.floor(now / 1000);
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    const p = secret ? await players.bySession(hash) : null;
    if (!p) return json({ error: 'Inte inloggad. Ladda om sidan.', code: 'signin' }, 401);
    if (p.kind !== 'account') return json({ error: 'Skapa ett konto för att få vänner.', code: 'guest' }, 403);
    if (isBanned(p, sec)) return json({ error: bannedText(p, cfg.contact) }, 403);
    if (req.method === 'POST') {
        const raw = await req.text();
        if (raw.length > 512) return json({ error: 'För stor.' }, 413);
        let body: FriendRequest;
        try { body = JSON.parse(raw) as FriendRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
        if (!body || typeof body !== 'object' || !ACTS.includes(body.act) || typeof body.pid !== 'string' || body.pid.length > 40) return json({ error: 'Trasig förfrågan.' }, 400);
        if (cfg.allow && !(await cfg.allow(hash))) return json({ error: 'För många ändringar. Vänta en stund.' }, 429);
        const why = await whyNot(store, p.pid, body.act, body.pid, sec);
        if (why) return json({ error: why }, 409);
        await act(store, p.pid, body, sec);
    }
    return json(await friendsReply(store, p.pid, cfg.key, sec, cfg.groups ? await cfg.groups(p.pid) : []));
}

type Rows = {
    friends: { a: string; b: string; since: number }[];
    asks: { from: string; to: string; at: number; no: boolean }[];
    /** `mute`: only their voice (D1 `blocks.mute`) */
    blocks: { who: string; whom: string; at: number; mute?: boolean }[];
};

/** Friendships in memory, over a player store's rows (the tests; the dev middleware saves `rows`). */
export function memoryFriendStore(people: () => { pid: string; name: string; look: string; kind: PlayerKind }[], rows: Rows = { friends: [], asks: [], blocks: [] }) {
    const person = (pid: string) => {
        const p = people().find((x) => x.pid === pid);
        return p ? { pid: p.pid, name: p.name, look: p.look ?? '', kind: p.kind } : null;
    };
    const plain = (pid: string): Person | null => { const p = person(pid); return p && { pid: p.pid, name: p.name, look: p.look }; };
    const drop = (a: string, b: string) => {
        rows.friends = rows.friends.filter((f) => !((f.a === a && f.b === b) || (f.a === b && f.b === a)));
        rows.asks = rows.asks.filter((q) => q.no || !((q.from === a && q.to === b) || (q.from === b && q.to === a)));
    };
    const store: FriendStore & { rows: Rows } = {
        rows,
        person: async (pid) => person(pid),
        friends: async (pid) => rows.friends.filter((f) => f.a === pid || f.b === pid)
            .map((f) => { const p = plain(f.a === pid ? f.b : f.a); return p && { ...p, since: f.since }; })
            .filter((f): f is Friend => !!f).sort((x, y) => x.name.localeCompare(y.name, 'sv')),
        incoming: async (pid, since) => rows.asks.filter((q) => !q.no && q.to === pid && q.at >= since)
            .map((q) => { const p = plain(q.from); return p && { ...p, at: q.at }; }).filter((q): q is Asking => !!q).sort((x, y) => y.at - x.at),
        outgoing: async (pid, since) => rows.asks.filter((q) => !q.no && q.from === pid && q.at >= since)
            .map((q) => { const p = plain(q.to); return p && { ...p, at: q.at }; }).filter((q): q is Asking => !!q).sort((x, y) => y.at - x.at),
        blocked: async (pid) => rows.blocks.filter((b) => b.who === pid && !b.mute).map((b) => plain(b.whom)).filter((p): p is Person => !!p),
        muted: async (pid) => rows.blocks.filter((b) => b.who === pid && b.mute).map((b) => plain(b.whom)).filter((p): p is Person => !!p),
        blockCount: async (who) => rows.blocks.filter((b) => b.who === who).length,
        isFriend: async (a, b) => rows.friends.some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a)),
        blocks: async (who, whom) => rows.blocks.some((b) => b.who === who && b.whom === whom && !b.mute),
        askedSince: async (from, since) => rows.asks.filter((q) => q.from === from && q.at >= since).length,
        asking: async (from, to, since) => rows.asks.some((q) => !q.no && q.from === from && q.to === to && q.at >= since),
        refusedAt: async (from, to) => Math.max(0, ...rows.asks.filter((q) => q.no && q.from === from && q.to === to).map((q) => q.at)),
        ask: async (from, to, at) => {
            rows.asks = rows.asks.filter((q) => !(q.from === from && q.to === to));
            rows.asks.push({ from, to, at, no: false });
        },
        refuse: async (from, to, at) => {
            rows.asks = rows.asks.filter((q) => !(q.from === from && q.to === to));
            rows.asks.push({ from, to, at, no: true });
        },
        befriend: async (a, b, at) => {
            drop(a, b);
            rows.asks = rows.asks.filter((q) => !((q.from === a && q.to === b) || (q.from === b && q.to === a)));
            rows.friends.push({ a, b, since: at });
        },
        part: async (a, b) => drop(a, b),
        block: async (who, whom, at) => {
            drop(who, whom);
            const had = rows.blocks.find((b) => b.who === who && b.whom === whom);
            if (!had) rows.blocks.push({ who, whom, at });
            else if (had.mute) { delete had.mute; had.at = at; }
        },
        unblock: async (who, whom) => { rows.blocks = rows.blocks.filter((b) => !(b.who === who && b.whom === whom && !b.mute)); },
        mute: async (who, whom, at) => {
            if (!rows.blocks.some((b) => b.who === who && b.whom === whom)) rows.blocks.push({ who, whom, at, mute: true });
        },
        unmute: async (who, whom) => { rows.blocks = rows.blocks.filter((b) => !(b.who === who && b.whom === whom && b.mute)); },
    };
    return store;
}
