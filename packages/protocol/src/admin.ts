// What moderators and admins can do: everything under /api/admin, for the page at /admin/. Shared by
// the Worker (D1 store, deploy/cloudflare/src/players.ts) and the dev middleware
// (apps/client/vite.config.ts). Not exported from index.ts: the page uses adminTypes.ts.
// Design: docs/design/admin.md.
import { isJson, jsonReply, sameOrigin } from './api.ts';
import { cookieValue, SESSION_COOKIE, type PlayerRow, type Role } from './accounts.ts';
import { FOREVER, mayAct, mayChangeBan, MODERATOR_BAN, WHY, ADMIN_PATH, type AdminDone, type AdminError, type AdminPlayer, type AdminView, type LogAct, type LogEntry, type AdminPlays } from './adminTypes.ts';
import { sha256Hex, TOKEN_SECONDS, type Order } from './jointoken.ts';
import { nameKey } from './names.ts';
import { tagWords, type TagStore } from './graffiti.ts';
import type { Note } from './notes.ts';
import { ranked, type PlayCount } from './plays.ts';
import type { ServerView } from './serverKeep.ts';
import { FRESH_SECONDS, memoryAccountStore, type AccountStore } from './signin.ts';

/** How long after signing in with a passkey staff can work (s), before they do it again. */
export const STAFF_SECONDS = 12 * 3600;
const LOG_SHOWN = 100;

export type AdminRow = PlayerRow & { lastSeen: number };
/** Which players: by name or pid, these, the staff, or those banned at `now`. */
export type Find = { text: string } | { pids: string[] } | { staff: true } | { bannedAt: number };

/** Each change is stored together with its log entry, both or neither. */
export interface AdminStore extends Pick<AccountStore, 'session' | 'credentialsOf'> {
    /** at most 50 */
    find(what: Find): Promise<AdminRow[]>;
    /** `until` null: lifts the ban */
    ban(id: string, until: number | null, by: string, why: string, log: LogEntry): Promise<void>;
    giveRole(id: string, role: Role, log: LogEntry): Promise<void>;
    /** a new name, and the old one's key, which the player can't have back; false: an account has the new one */
    renameBy(id: string, name: string, key: string, refused: string, log: LogEntry): Promise<boolean>;
    addLog(log: LogEntry): Promise<void>;
    /** the newest first */
    logs(n: number): Promise<LogEntry[]>;
}

/** What staff do with load tests. `log`: what to write of it in the log. */
export type LoadAct = 'start' | 'stop' | 'keep' | 'forget';
/** Load tests (packages/load, which reads what the page sends; docs/design/load-test.md). */
export interface LoadApi {
    /** everything the page shows, or one run */
    view(run?: string): Promise<unknown>;
    act(what: LoadAct, body: Record<string, unknown>): Promise<{ error?: string; log?: { name: string; detail: string } }>;
}

/** The running game: the game server and the notice boards. */
export interface Town {
    /** what the game server answered, null if it didn't */
    order(o: Order): Promise<{ online?: string[] } | null>;
    notes(): Promise<Note[]>;
    /** the note that was taken down, null if there is none */
    removeNote(id: string): Promise<Note | null>;
    /** how many times each song has been played (plays.ts) */
    plays(): Promise<PlayCount[]>;
    /** how the game server is doing, with its minutes after `since` (epoch ms); one that sleeps isn't woken */
    server(since: number): Promise<ServerView>;
    load: LoadApi;
    /** the graffiti wall */
    tags: Pick<TagStore, 'live' | 'wipe'>;
}

type Ctx = { store: AdminStore; town: Town; me: PlayerRow; since: number; sec: number; url: URL; body: Record<string, unknown> };

const refuse = (status: number, error: string, code?: AdminError['code']) => jsonReply({ error, ...(code ? { code } : {}) } satisfies AdminError, status);
const NOBODY = () => refuse(404, 'Spelaren finns inte.');
const NOT_YOURS = () => refuse(403, 'Det får du inte göra.');
const done = (dropped = true) => jsonReply({ ok: true, dropped } satisfies AdminDone);

const show = (p: AdminRow, online: Set<string>, sec: number): AdminPlayer => {
    const banned = (p.bannedUntil ?? 0) > sec;
    return {
        pid: p.pid, kind: p.kind, name: p.name, role: p.role, owner: p.owner, lastSeen: p.lastSeen, online: online.has(p.pid),
        bannedUntil: banned ? p.bannedUntil : null, bannedWhy: banned ? p.bannedWhy : '', bannedBy: banned ? p.bannedBy : '',
    };
};
const entry = (c: Ctx, act: LogAct, pid: string, name: string, detail: string): LogEntry => ({ at: c.sec, byPid: c.me.pid, byName: c.me.name, act, pid, name, detail });

/** One line of text, without control characters or ones that turn text round. */
const line = (x: unknown, max: number) => typeof x === 'string'
    ? [...x.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/ +/g, ' ').trim()].slice(0, max).join('') : '';

async function onlinePids(c: Ctx): Promise<string[] | null> {
    const r = await c.town.order({ act: 'who' });
    return r?.online ?? null;
}

async function overview(c: Ctx): Promise<Response> {
    const pids = await onlinePids(c);
    const on = new Set(pids ?? []);
    const some = async (what: Find) => (await c.store.find(what)).map((p) => show(p, on, c.sec));
    const view: AdminView = {
        me: { pid: c.me.pid, name: c.me.name, role: c.me.role },
        online: pids && await some({ pids }),
        banned: await some({ bannedAt: c.sec }),
        notes: (await c.town.notes()).sort((a, b) => b.at - a.at),
        tags: (await c.town.tags.live(c.sec)).sort((a, b) => b.at - a.at),
    };
    if (c.me.role === 'admin') {
        view.staff = await some({ staff: true });
        view.log = await c.store.logs(LOG_SHOWN);
    }
    return jsonReply(view);
}

/** ?since=<epoch ms>: only the minutes after it (the page has the others). */
async function server(c: Ctx): Promise<Response> {
    const since = Number(c.url.searchParams.get('since') ?? 0);
    return jsonReply(await c.town.server(Number.isFinite(since) && since > 0 ? since : 0));
}

async function search(c: Ctx): Promise<Response> {
    const text = line(c.url.searchParams.get('q'), 40);
    if (text.length < 2) return jsonReply({ players: [] });
    const on = new Set(await onlinePids(c) ?? []);
    return jsonReply({ players: (await c.store.find({ text })).map((p) => show(p, on, c.sec)) });
}

async function target(c: Ctx): Promise<AdminRow | Response> {
    if (typeof c.body.pid !== 'string') return NOBODY();
    const p = (await c.store.find({ pids: [c.body.pid] }))[0];
    if (!p) return NOBODY();
    return mayAct(c.me, p) ? p : NOT_YOURS();
}

/** What can't be taken back easily takes a sign-in just now. */
const CONFIRM = (c: Ctx) => c.sec - c.since < FRESH_SECONDS ? null : refuse(403, 'Bekräfta först att det är du.', 'reauth');

/** {pid, minutes (null: for good), why}. The player is out at once. */
async function ban(c: Ctx): Promise<Response> {
    const p = await target(c);
    if (p instanceof Response) return p;
    const { minutes } = c.body;
    const why = line(c.body.why, WHY.max);
    if ([...why].length < WHY.min) return refuse(400, 'Skriv en orsak. Spelaren får se den.');
    if (minutes !== null && !(Number.isInteger(minutes) && (minutes as number) >= 1)) return refuse(400, 'Hur länge?');
    if (!mayChangeBan(c.me, p, c.sec)) return NOT_YOURS();
    if (c.me.role !== 'admin' && (minutes === null || (minutes as number) > MODERATOR_BAN)) return NOT_YOURS();
    if (minutes === null) {
        const no = CONFIRM(c);
        if (no) return no;
    }
    const until = minutes === null ? FOREVER : Math.min(FOREVER, c.sec + (minutes as number) * 60);
    await c.store.ban(p.id, until, c.me.pid, why, entry(c, 'ban', p.pid, p.name, `${minutes === null ? 'för gott' : `${minutes as number} min`}: ${why}`));
    // join tokens handed out before now are good for a while yet: the game server refuses them
    return done(!!await c.town.order({ act: 'drop', pid: p.pid, hold: Math.min(TOKEN_SECONDS, until - c.sec), text: '' }));
}

async function unban(c: Ctx): Promise<Response> {
    const p = await target(c);
    if (p instanceof Response) return p;
    if (!mayChangeBan(c.me, p, c.sec)) return NOT_YOURS();
    await c.store.ban(p.id, null, '', '', entry(c, 'unban', p.pid, p.name, ''));
    return done(!!await c.town.order({ act: 'free', pid: p.pid }));
}

/** {pid}: the player gets a name that says nothing, can't take the old one back, and is told so. */
async function rename(c: Ctx): Promise<Response> {
    const p = await target(c);
    if (p instanceof Response) return p;
    for (let i = 0; i < 20; i++) {
        const name = `Namnlös ${String(crypto.getRandomValues(new Uint32Array(1))[0]! % 10000).padStart(4, '0')}`;
        if (!(await c.store.renameBy(p.id, name, nameKey(name), p.nameKey, entry(c, 'rename', p.pid, p.name, name)))) continue;
        // back in by itself, with a token under the new name; one from before has the old
        return done(!!await c.town.order({ act: 'drop', pid: p.pid, hold: 0, text: `Ditt namn gick inte att ha kvar, så du heter ${name} så länge. Ladda om sidan för att välja ett annat.` }));
    }
    return refuse(503, 'Det gick inte just nu. Försök igen.');
}

/** {pid, role}: '', 'moderator' or 'admin'. The owner is made with deploy/cloudflare/set-admin.sh --owner. */
async function role(c: Ctx): Promise<Response> {
    if (c.me.role !== 'admin') return NOT_YOURS();
    const p = await target(c);
    if (p instanceof Response) return p;
    const to = c.body.role;
    if (to !== '' && to !== 'moderator' && to !== 'admin') return NOT_YOURS();
    const no = CONFIRM(c);
    if (no) return no;
    if (to !== '' && p.kind !== 'account') return refuse(400, `Bara den som har ett konto kan bli ${to}.`);
    if (to !== '' && !(await c.store.credentialsOf(p.id)).some((k) => k.type === 'passkey')) return refuse(400, `${p.name} behöver först lägga till en passkey, under Konto i spelets meny.`);
    await c.store.giveRole(p.id, to, entry(c, 'role', p.pid, p.name, to || 'ingen'));
    return done();
}

/** {id} */
async function takeDown(c: Ctx): Promise<Response> {
    const n = typeof c.body.id === 'string' ? await c.town.removeNote(c.body.id) : null;
    if (!n) return refuse(404, 'Lappen finns inte.');
    await c.store.addLog(entry(c, 'note', '', n.author, line(n.text, 100)));
    return done();
}

/** {id}: a tag off the graffiti wall for good. Whoever made it can't make another that day. */
async function wipeTag(c: Ctx): Promise<Response> {
    const id = c.body.id;
    const t = typeof id === 'number' && Number.isInteger(id) ? (await c.town.tags.live(c.sec)).find((x) => x.id === id) : undefined;
    if (!t) return refuse(404, 'Taggen finns inte.');
    await c.town.tags.wipe(t.id);
    await c.store.addLog(entry(c, 'tag', t.pid, t.name, tagWords(t.parts)));
    return done();
}

/** How many times each song has been played, the most played first: for all staff, a count per song and nothing about who. */
async function plays(c: Ctx): Promise<Response> {
    return jsonReply({ plays: ranked(await c.town.plays()) } satisfies AdminPlays);
}

/** ?run=<id>: one kept run, with its curves. For admins alone, as everything about load tests. */
async function loads(c: Ctx): Promise<Response> {
    if (c.me.role !== 'admin') return NOT_YOURS();
    const run = c.url.searchParams.get('run') ?? undefined;
    const v = await c.town.load.view(run);
    return v ? jsonReply(v) : refuse(404, 'Testet finns inte kvar.');
}

const load = (what: LoadAct) => async (c: Ctx): Promise<Response> => {
    if (c.me.role !== 'admin') return NOT_YOURS();
    if (what === 'start') {
        const no = CONFIRM(c);
        if (no) return no;
    }
    const r = await c.town.load.act(what, c.body);
    if (r.error !== undefined) return refuse(400, r.error);
    if (r.log) await c.store.addLog(entry(c, what === 'stop' ? 'load-stop' : 'load', '', line(r.log.name, 40), line(r.log.detail, 200)));
    return done();
};

const GET: Record<string, (c: Ctx) => Promise<Response>> = { '': overview, '/players': search, '/server': server, '/load': loads, '/plays': plays };
const POST: Record<string, (c: Ctx) => Promise<Response>> = { '/ban': ban, '/unban': unban, '/rename': rename, '/role': role, '/note': takeDown, '/tag': wipeTag, '/load/start': load('start'), '/load/stop': load('stop'), '/load/keep': load('keep'), '/load/forget': load('forget') };

/** Who of the staff a request comes from, by its session cookie, or the refusal: the same rule for
 *  /api/admin and /api/photos. `sec`: now, unix s. */
export async function staffOf(req: Request, store: Pick<AccountStore, 'session'>, sec: number): Promise<{ me: PlayerRow; since: number } | Response> {
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const s = secret ? await store.session(await sha256Hex(secret)) : null;
    // only a session that a passkey opened: whoever gets into someone's mailbox is no moderator
    if (s?.via !== 'passkey' || sec - s.since >= STAFF_SECONDS) return refuse(401, 'Logga in med din passkey.', 'sign-in');
    const me = s.player;
    if (me.kind !== 'account' || !me.role || (me.bannedUntil ?? 0) > sec) return refuse(403, `${me.name} är varken moderator eller admin.`);
    return { me, since: s.since };
}

/** Who may see and send photo jobs' photos (photos.ts): admins, signed in as for /api/admin; their
 *  name, or the refusal. `now` in ms. */
export const photoAdmin = (store: Pick<AccountStore, 'session'>) => async (req: Request, now: number): Promise<string | Response> => {
    const s = await staffOf(req, store, Math.floor(now / 1000));
    if (s instanceof Response) return s;
    return s.me.role === 'admin' ? s.me.name : refuse(403, 'Fotojobben är bara för admins.');
};

/** Everything under /api/admin. `now` in ms. */
export async function handleAdmin(req: Request, store: AdminStore, town: Town, now = Date.now()): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.slice(ADMIN_PATH.length).replace(/\/$/, '');
    const isGet = req.method === 'GET';
    const table = isGet ? GET : POST;
    const run = Object.hasOwn(table, path) ? table[path] : undefined;
    if (!run || (!isGet && req.method !== 'POST')) return refuse(404, 'Finns inte.');
    if (!isGet && (!isJson(req) || !sameOrigin(req))) return refuse(403, 'Fel ursprung.');

    const sec = Math.floor(now / 1000);
    const s = await staffOf(req, store, sec);
    if (s instanceof Response) return s;
    const { me } = s;

    let body: Record<string, unknown> = {};
    if (!isGet) {
        const raw = await req.text();
        if (raw.length > 2048) return refuse(413, 'För stor.');
        try {
            const b = JSON.parse(raw) as unknown;
            if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('not an object');
            body = b as Record<string, unknown>;
        } catch { return refuse(400, 'Trasig förfrågan.'); }
    }
    return run({ store, town, me, since: s.since, sec, url, body });
}

type MemoryRows = NonNullable<Parameters<typeof memoryAccountStore>[0]> & { log?: LogEntry[] };

/** Accounts and what staff do to them in memory (tests; the dev middleware saves `rows` to a file). */
export function memoryAdminStore(start: MemoryRows = { players: [], sessions: [] }): AccountStore & AdminStore & { rows: MemoryRows } {
    const accounts = memoryAccountStore(start);
    const rows: MemoryRows & { log: LogEntry[] } = Object.assign(accounts.rows, { log: start.log ?? [] });
    const set = (id: string, change: Partial<PlayerRow>, log: LogEntry) => {
        Object.assign(rows.players.find((p) => p.id === id)!, change);
        rows.log.push(log);
    };
    return {
        ...accounts,
        rows,
        find: async (what) => {
            const is = (p: PlayerRow): boolean => 'text' in what ? p.pid === what.text || (nameKey(what.text) !== '' && p.nameKey.includes(nameKey(what.text)))
                : 'pids' in what ? what.pids.includes(p.pid) : 'staff' in what ? !!p.role : (p.bannedUntil ?? 0) > what.bannedAt;
            const all = rows.players.filter(is).sort((a, b) => b.lastSeen - a.lastSeen || a.pid.localeCompare(b.pid)).slice(0, 50);
            return Promise.all(all.map(async (p) => ({ ...(await accounts.player(p.id))!, lastSeen: p.lastSeen })));
        },
        ban: async (id, until, by, why, log) => set(id, { bannedUntil: until, bannedBy: by, bannedWhy: why }, log),
        giveRole: async (id, to, log) => set(id, { role: to }, log),
        renameBy: async (id, name, key, refused, log) => {
            if (rows.players.some((p) => p.kind === 'account' && p.nameKey === key && p.id !== id)) return false;
            set(id, { name, nameKey: key, nameRefused: refused }, log);
            return true;
        },
        addLog: async (log) => { rows.log.push(log); },
        logs: async (n) => rows.log.slice(-n).reverse(),
    };
}
