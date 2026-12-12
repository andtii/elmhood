// Groups with their own kept chat (docs/design/friends.md, stage 3): friends make a group, its
// members write to each other wherever they are, and what was written is kept, so a member reads
// what was said while away. Kept by the Worker in D1 (deploy/cloudflare/src/friends.ts) and in dev
// in a file; pure but for its store, tested (groups.test.ts).
//
// Lines are told live through the game server: after writing, the page sends `notice {kind:
// 'group', game: <group id>}`, and the server passes it to the members online that the writer's
// pass names (friends.ts `PassGroup`); they ask here again. A forged notice shows nothing.
import { cookieValue, isBanned, bannedText, sameOrigin, SESSION_COOKIE, type PlayerStore } from './accounts.ts';
import { sha256Hex } from './jointoken.ts';
import { checkName, type Blocklist } from './names.ts';
import { cleanChat, CHAT_MAX_TEXT } from './chat.ts';
import { friendsReply, type FriendStore, type PassGroup, type Person } from './friends.ts';

export const GROUPS_PATH = '/api/groups';
/** At most this many in a group: a chat to read, not a crowd; "Ring gruppen" rings up to CALL_MOST. */
export const GROUP_MOST = 12;
/** A player is in at most this many groups (the pass names them all). */
export const GROUPS_EACH = 20;
/** Each group keeps its last this many lines... */
export const GROUP_LINES = 200;
/** ...and none older than this (s); the daily cron forgets the rest. */
export const GROUP_KEEP_S = 30 * 24 * 3600;
/** Writing: at most this many lines in GROUP_BURST_S seconds, and GROUP_MINUTE a minute. */
export const GROUP_BURST = 5;
export const GROUP_BURST_S = 5;
export const GROUP_MINUTE = 40;

export type GroupInfo = { id: number; name: string; owner: string; members: Person[]; last: number };
/** One line: its number in the group (grows by one), who wrote it, when (unix s). */
export type GroupLine = { n: number; pid: string; name: string; text: string; at: number };
/** The groups we are in; with `?id=` that group's lines after `?after=`; after a change a new pass. */
export type GroupsReply = { groups: GroupInfo[]; group?: number; lines?: GroupLine[]; pass?: string };
export type GroupsError = { error: string; code?: 'guest' | 'signin' };

/** make (name, pids: friends to have in it), add (group, pid: a friend), remove (group, pid: ourself
 *  to leave, anyone if we made it), rename (group, name; its maker), say (group, text). */
export type GroupAct = 'make' | 'add' | 'remove' | 'rename' | 'say';
export type GroupRequest = { act: GroupAct; group?: number; name?: string; pids?: string[]; pid?: string; text?: string };

/** Where groups live: D1 in production, memory in the tests and in dev. */
export interface GroupStore {
    /** the groups `pid` is in, with their members and last line's number */
    groupsOf(pid: string): Promise<GroupInfo[]>;
    group(id: number): Promise<{ id: number; name: string; owner: string } | null>;
    members(id: number): Promise<string[]>;
    /** how many groups `pid` is in */
    count(pid: string): Promise<number>;
    make(name: string, owner: string, at: number): Promise<number>;
    join(id: number, pid: string, at: number): Promise<void>;
    /** `pid` leaves; the next member in becomes the owner when it was them; the last one out ends it */
    leave(id: number, pid: string): Promise<void>;
    rename(id: number, name: string): Promise<void>;
    /** lines after `after`, at most `most`, oldest first, leaving out those written by `hide` */
    lines(id: number, after: number, most: number, hide: string[]): Promise<GroupLine[]>;
    /** lines `pid` wrote since then, in any group */
    said(pid: string, sinceSec: number): Promise<number>;
    /** a new line; only the last GROUP_LINES are kept */
    say(id: number, pid: string, text: string, at: number): Promise<number>;
}

export type GroupsConfig = {
    key: string;
    contact?: string;
    blocklist?: Blocklist;
    /** the private word list's filter (wordfilter.ts): true when a line holds a listed word */
    blocked?: (text: string) => boolean;
    allow?: (sessionHash: string) => Promise<boolean>;
};

/** The groups for the pass. */
export async function passGroups(store: GroupStore, pid: string): Promise<PassGroup[]> {
    return (await store.groupsOf(pid)).map((g) => ({ id: g.id, members: g.members.map((m) => m.pid) }));
}

const json = (body: GroupsReply | GroupsError, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const ACTS: readonly GroupAct[] = ['make', 'add', 'remove', 'rename', 'say'];
const isPid = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 40;

/** Does what `r` asks, or says why not (Swedish). */
async function act(groups: GroupStore, friends: FriendStore, me: string, r: GroupRequest, cfg: GroupsConfig, sec: number): Promise<string | null> {
    if (r.act === 'make') {
        const name = checkName(r.name, cfg.blocklist);
        if (!name.ok) return name.error.replace('Namnet', 'Gruppens namn').replace('namnet', 'gruppnamnet');
        const pids = [...new Set((r.pids ?? []).filter((p) => p !== me))];
        if (pids.length === 0) return 'Välj minst en vän att ha i gruppen.';
        if (pids.length + 1 > GROUP_MOST) return `Högst ${GROUP_MOST} i en grupp.`;
        if ((await groups.count(me)) >= GROUPS_EACH) return `Du är redan med i ${GROUPS_EACH} grupper.`;
        for (const p of pids) {
            if (!(await friends.isFriend(me, p))) return 'Du kan bara ha vänner i gruppen.';
            if ((await groups.count(p)) >= GROUPS_EACH) return `${(await friends.person(p))?.name ?? 'En vän'} är redan med i ${GROUPS_EACH} grupper.`;
        }
        const id = await groups.make(name.name, me, sec);
        await groups.join(id, me, sec);
        for (const p of pids) await groups.join(id, p, sec);
        return null;
    }
    const g = typeof r.group === 'number' ? await groups.group(r.group) : null;
    const members = g ? await groups.members(g.id) : [];
    if (!g || !members.includes(me)) return 'Du är inte med i den gruppen.';
    if (r.act === 'say') {
        const text = cleanChat(typeof r.text === 'string' ? r.text : '');
        if (!text) return 'Skriv något.';
        if (cfg.blocked?.(text)) return 'Det där går inte att skriva här.';
        if ((await groups.said(me, sec - GROUP_BURST_S)) >= GROUP_BURST || (await groups.said(me, sec - 60)) >= GROUP_MINUTE) return 'Lugn: vänta lite innan du skriver igen.';
        await groups.say(g.id, me, text, sec);
        return null;
    }
    if (r.act === 'add') {
        if (!isPid(r.pid) || members.includes(r.pid)) return 'Hen är redan med.';
        if (!(await friends.isFriend(me, r.pid))) return 'Du kan bara lägga till dina vänner.';
        if (members.length >= GROUP_MOST) return `Högst ${GROUP_MOST} i en grupp.`;
        if ((await groups.count(r.pid)) >= GROUPS_EACH) return `Hen är redan med i ${GROUPS_EACH} grupper.`;
        await groups.join(g.id, r.pid, sec);
        return null;
    }
    if (r.act === 'remove') {
        if (!isPid(r.pid) || !members.includes(r.pid)) return 'Hen är inte med i gruppen.';
        if (r.pid !== me && g.owner !== me) return 'Bara den som gjorde gruppen kan ta bort någon.';
        await groups.leave(g.id, r.pid);
        return null;
    }
    // rename
    if (g.owner !== me) return 'Bara den som gjorde gruppen kan byta namn på den.';
    const name = checkName(r.name, cfg.blocklist);
    if (!name.ok) return name.error.replace('Namnet', 'Gruppens namn').replace('namnet', 'gruppnamnet');
    await groups.rename(g.id, name.name);
    return null;
}

/**
 * `GET /api/groups`: the groups we are in; `?id=<group>&after=<n>`: also that group's lines after
 * line n (at most GROUP_LINES; those of players we block left out). `POST` a `GroupRequest`: the
 * same, with a new pass for the game server. Accounts only, as friends.
 */
export async function handleGroups(req: Request, players: PlayerStore, groups: GroupStore, friends: FriendStore, cfg: GroupsConfig, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Fel metod.' }, 405);
    if (req.method === 'POST') {
        if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'Fel innehållstyp.' }, 415);
        if (!sameOrigin(req)) return json({ error: 'Fel ursprung.' }, 403);
    }
    const sec = Math.floor(now / 1000);
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    const p = secret ? await players.bySession(hash) : null;
    if (!p) return json({ error: 'Inte inloggad. Ladda om sidan.', code: 'signin' }, 401);
    if (p.kind !== 'account') return json({ error: 'Skapa ett konto för att ha grupper.', code: 'guest' }, 403);
    if (isBanned(p, sec)) return json({ error: bannedText(p, cfg.contact) }, 403);
    const reply: GroupsReply = { groups: [] };
    let read = NaN, after = 0;
    if (req.method === 'POST') {
        const raw = await req.text();
        if (raw.length > 2048) return json({ error: 'För stor.' }, 413);
        let body: GroupRequest;
        try { body = JSON.parse(raw) as GroupRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
        if (!body || typeof body !== 'object' || !ACTS.includes(body.act) || (body.group !== undefined && !Number.isInteger(body.group))
            || (body.pids !== undefined && (!Array.isArray(body.pids) || body.pids.length > GROUP_MOST || !body.pids.every(isPid)))
            || (body.text !== undefined && (typeof body.text !== 'string' || body.text.length > CHAT_MAX_TEXT * 4))) return json({ error: 'Trasig förfrågan.' }, 400);
        if (body.act !== 'say' && cfg.allow && !(await cfg.allow(hash))) return json({ error: 'För många ändringar. Vänta en stund.' }, 429);
        const why = await act(groups, friends, p.pid, body, cfg, sec);
        if (why) return json({ error: why }, 409);
        if (body.act === 'say' && body.group !== undefined) read = body.group;
        if (body.act !== 'say') reply.pass = (await friendsReply(friends, p.pid, cfg.key, sec, await passGroups(groups, p.pid))).pass;
    } else {
        const q = new URL(req.url).searchParams;
        if (q.has('id')) { read = Number(q.get('id')); after = Math.max(0, Math.floor(Number(q.get('after')) || 0)); }
    }
    reply.groups = await groups.groupsOf(p.pid);
    if (Number.isInteger(read) && reply.groups.some((g) => g.id === read)) {
        const hide = (await friends.blocked(p.pid)).map((b) => b.pid);
        reply.group = read;
        reply.lines = await groups.lines(read, after, GROUP_LINES, hide);
    }
    return json(reply);
}

type GroupRows = {
    groups: { id: number; name: string; owner: string; made: number }[];
    members: { group: number; pid: string; at: number }[];
    lines: { group: number; n: number; pid: string; text: string; at: number }[];
};

/** Groups in memory (the tests; the dev middleware saves `rows`). `people` gives names and looks. */
export function memoryGroupStore(people: () => { pid: string; name: string; look: string }[], rows: GroupRows = { groups: [], members: [], lines: [] }) {
    const person = (pid: string): Person => { const p = people().find((x) => x.pid === pid); return { pid, name: p?.name ?? '', look: p?.look ?? '' }; };
    const membersOf = (id: number) => rows.members.filter((m) => m.group === id).sort((a, b) => a.at - b.at).map((m) => m.pid);
    const last = (id: number) => Math.max(0, ...rows.lines.filter((l) => l.group === id).map((l) => l.n));
    const store: GroupStore & { rows: GroupRows } = {
        rows,
        groupsOf: async (pid) => rows.groups.filter((g) => rows.members.some((m) => m.group === g.id && m.pid === pid))
            .map((g) => ({ id: g.id, name: g.name, owner: g.owner, members: membersOf(g.id).map(person), last: last(g.id) }))
            .sort((a, b) => a.name.localeCompare(b.name, 'sv')),
        group: async (id) => { const g = rows.groups.find((x) => x.id === id); return g ? { id: g.id, name: g.name, owner: g.owner } : null; },
        members: async (id) => membersOf(id),
        count: async (pid) => rows.members.filter((m) => m.pid === pid).length,
        make: async (name, owner, at) => {
            const id = Math.max(0, ...rows.groups.map((g) => g.id)) + 1;
            rows.groups.push({ id, name, owner, made: at });
            return id;
        },
        join: async (id, pid, at) => { if (!rows.members.some((m) => m.group === id && m.pid === pid)) rows.members.push({ group: id, pid, at }); },
        leave: async (id, pid) => {
            rows.members = rows.members.filter((m) => !(m.group === id && m.pid === pid));
            const left = membersOf(id), g = rows.groups.find((x) => x.id === id);
            if (left.length === 0) {
                rows.groups = rows.groups.filter((x) => x.id !== id);
                rows.lines = rows.lines.filter((l) => l.group !== id);
            } else if (g && g.owner === pid) g.owner = left[0]!;
        },
        rename: async (id, name) => { const g = rows.groups.find((x) => x.id === id); if (g) g.name = name; },
        lines: async (id, after, most, hide) => rows.lines.filter((l) => l.group === id && l.n > after && !hide.includes(l.pid))
            .sort((a, b) => a.n - b.n).slice(-most).map((l) => ({ n: l.n, pid: l.pid, name: person(l.pid).name, text: l.text, at: l.at })),
        said: async (pid, since) => rows.lines.filter((l) => l.pid === pid && l.at >= since).length,
        say: async (id, pid, text, at) => {
            const n = last(id) + 1;
            rows.lines.push({ group: id, n, pid, text, at });
            const mine = rows.lines.filter((l) => l.group === id);
            if (mine.length > GROUP_LINES) {
                const cut = mine.sort((a, b) => a.n - b.n)[mine.length - GROUP_LINES - 1]!.n;
                rows.lines = rows.lines.filter((l) => l.group !== id || l.n > cut);
            }
            return n;
        },
    };
    return store;
}

/** The daily forgetting for the memory store: lines past GROUP_KEEP_S. */
export function forgetOldLines(rows: GroupRows, nowSec: number) {
    rows.lines = rows.lines.filter((l) => l.at >= nowSec - GROUP_KEEP_S);
}
