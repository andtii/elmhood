// Friends in D1 (packages/protocol/src/friends.ts has the rules): who is friends with whom, the
// requests and the no's, and who blocks whom, all by public id. Its own tables, made on first use
// next to the players' (players.ts; `blocks` is made there, as deleting an account deletes its rows
// at once); the daily cron forgets old requests and the rows of players who are gone (an account
// deleted, a guest forgotten).
import type { PlayerKind } from '../../../packages/protocol/src/jointoken.ts';
import { ASK_KEEP_S, type Asking, type Friend, type FriendStore, type Person } from '../../../packages/protocol/src/friends.ts';
import { GROUP_KEEP_S, GROUP_LINES, type GroupInfo, type GroupLine, type GroupStore } from '../../../packages/protocol/src/groups.ts';

export const FRIENDS_SCHEMA = [
    // one row each way, so a player's friends are one index lookup
    `CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, since INTEGER NOT NULL, PRIMARY KEY (a, b))`,
    // a request waiting (no = 0), or a no (no = 1) kept so the same request waits a day
    `CREATE TABLE IF NOT EXISTS friend_asks (src TEXT NOT NULL, dst TEXT NOT NULL, at INTEGER NOT NULL, no INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (src, dst))`,
    `CREATE INDEX IF NOT EXISTS friend_asks_dst ON friend_asks(dst)`,
];

export async function makeFriendsSchema(db: D1Database): Promise<void> {
    await db.batch(FRIENDS_SCHEMA.map((s) => db.prepare(s)));
}

let ready: Promise<void> | null = null;
/** makeFriendsSchema once per Worker isolate (a failure is retried on the next request). */
export function ensureFriendsSchema(db: D1Database): Promise<void> {
    ready ??= makeFriendsSchema(db).catch((e) => { ready = null; throw e; });
    return ready;
}

type P = { pid: string; name: string; look: string };
const person = (r: P): Person => ({ pid: r.pid, name: r.name, look: r.look ?? '' });

export function d1FriendStore(db: D1Database): FriendStore {
    const one = async (sql: string, ...args: (string | number)[]) => !!(await db.prepare(sql).bind(...args).first());
    const asks = async (mine: 'src' | 'dst', pid: string, since: number) => {
        const other = mine === 'src' ? 'dst' : 'src';
        const r = await db.prepare(`SELECT p.pid, p.name, p.look, q.at FROM friend_asks q JOIN players p ON p.pid = q.${other}
            WHERE q.${mine} = ?1 AND q.no = 0 AND q.at >= ?2 ORDER BY q.at DESC`).bind(pid, since).all<P & { at: number }>();
        return r.results.map((x): Asking => ({ ...person(x), at: x.at }));
    };
    const between = (a: string, b: string) => [a, b, b, a] as const;
    // the blocked (mute 0) or the muted (1)
    const listed = async (pid: string, mute: number) => {
        const r = await db.prepare(`SELECT p.pid, p.name, p.look FROM blocks k JOIN players p ON p.pid = k.whom WHERE k.who = ? AND k.mute = ? ORDER BY p.name`).bind(pid, mute).all<P>();
        return r.results.map(person);
    };
    return {
        person: async (pid) => {
            const r = await db.prepare(`SELECT pid, name, look, kind FROM players WHERE pid = ?`).bind(pid).first<P & { kind: PlayerKind }>();
            return r ? { ...person(r), kind: r.kind } : null;
        },
        friends: async (pid) => {
            const r = await db.prepare(`SELECT p.pid, p.name, p.look, f.since FROM friends f JOIN players p ON p.pid = f.b WHERE f.a = ? ORDER BY p.name`).bind(pid).all<P & { since: number }>();
            return r.results.map((x): Friend => ({ ...person(x), since: x.since })).sort((x, y) => x.name.localeCompare(y.name, 'sv'));
        },
        incoming: (pid, since) => asks('dst', pid, since),
        outgoing: (pid, since) => asks('src', pid, since),
        blocked: (pid) => listed(pid, 0),
        muted: (pid) => listed(pid, 1),
        blockCount: async (who) => (await db.prepare(`SELECT COUNT(*) AS n FROM blocks WHERE who = ?`).bind(who).first<{ n: number }>())?.n ?? 0,
        isFriend: (a, b) => one(`SELECT 1 FROM friends WHERE a = ? AND b = ?`, a, b),
        blocks: (who, whom) => one(`SELECT 1 FROM blocks WHERE who = ? AND whom = ? AND mute = 0`, who, whom),
        askedSince: async (from, since) => (await db.prepare(`SELECT COUNT(*) AS n FROM friend_asks WHERE src = ? AND at >= ?`).bind(from, since).first<{ n: number }>())?.n ?? 0,
        asking: (from, to, since) => one(`SELECT 1 FROM friend_asks WHERE src = ? AND dst = ? AND no = 0 AND at >= ?`, from, to, since),
        refusedAt: async (from, to) => (await db.prepare(`SELECT at FROM friend_asks WHERE src = ? AND dst = ? AND no = 1`).bind(from, to).first<{ at: number }>())?.at ?? 0,
        ask: async (from, to, at) => {
            await db.prepare(`INSERT INTO friend_asks (src, dst, at, no) VALUES (?1, ?2, ?3, 0) ON CONFLICT (src, dst) DO UPDATE SET at = ?3, no = 0`).bind(from, to, at).run();
        },
        refuse: async (from, to, at) => {
            await db.prepare(`INSERT INTO friend_asks (src, dst, at, no) VALUES (?1, ?2, ?3, 1) ON CONFLICT (src, dst) DO UPDATE SET at = ?3, no = 1`).bind(from, to, at).run();
        },
        befriend: async (a, b, at) => {
            await db.batch([
                db.prepare(`DELETE FROM friend_asks WHERE (src = ? AND dst = ?) OR (src = ? AND dst = ?)`).bind(...between(a, b)),
                db.prepare(`INSERT OR IGNORE INTO friends (a, b, since) VALUES (?, ?, ?)`).bind(a, b, at),
                db.prepare(`INSERT OR IGNORE INTO friends (a, b, since) VALUES (?, ?, ?)`).bind(b, a, at),
            ]);
        },
        part: async (a, b) => {
            await db.batch([
                db.prepare(`DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)`).bind(...between(a, b)),
                db.prepare(`DELETE FROM friend_asks WHERE no = 0 AND ((src = ? AND dst = ?) OR (src = ? AND dst = ?))`).bind(...between(a, b)),
            ]);
        },
        block: async (who, whom, at) => {
            await db.batch([
                db.prepare(`DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)`).bind(...between(who, whom)),
                db.prepare(`DELETE FROM friend_asks WHERE no = 0 AND ((src = ? AND dst = ?) OR (src = ? AND dst = ?))`).bind(...between(who, whom)),
                // a mute of them becomes the block
                db.prepare(`INSERT INTO blocks (who, whom, at, mute) VALUES (?1, ?2, ?3, 0) ON CONFLICT (who, whom) DO UPDATE SET at = ?3, mute = 0 WHERE mute = 1`).bind(who, whom, at),
            ]);
        },
        unblock: async (who, whom) => { await db.prepare(`DELETE FROM blocks WHERE who = ? AND whom = ? AND mute = 0`).bind(who, whom).run(); },
        mute: async (who, whom, at) => { await db.prepare(`INSERT OR IGNORE INTO blocks (who, whom, at, mute) VALUES (?, ?, ?, 1)`).bind(who, whom, at).run(); },
        unmute: async (who, whom) => { await db.prepare(`DELETE FROM blocks WHERE who = ? AND whom = ? AND mute = 1`).bind(who, whom).run(); },
    };
}

/** Once a day: requests and no's older than ASK_KEEP_S, and every row of a player who is gone. */
export async function forgetFriends(db: D1Database, now: number) {
    const gone = (c: string) => `${c} NOT IN (SELECT pid FROM players)`;
    await db.batch([
        db.prepare(`DELETE FROM friend_asks WHERE at < ?`).bind(now - ASK_KEEP_S),
        db.prepare(`DELETE FROM friend_asks WHERE ${gone('src')} OR ${gone('dst')}`),
        db.prepare(`DELETE FROM friends WHERE ${gone('a')} OR ${gone('b')}`),
        db.prepare(`DELETE FROM blocks WHERE ${gone('who')} OR ${gone('whom')}`),
    ]);
}

// Groups (packages/protocol/src/groups.ts): `friend_groups` (GROUPS is a word of SQL's), their
// members in the order they came, and the kept lines, numbered within each group.
export const GROUPS_SCHEMA = [
    `CREATE TABLE IF NOT EXISTS friend_groups (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, owner TEXT NOT NULL, made INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS group_members (grp INTEGER NOT NULL, pid TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (grp, pid))`,
    `CREATE INDEX IF NOT EXISTS group_members_pid ON group_members(pid)`,
    `CREATE TABLE IF NOT EXISTS group_lines (grp INTEGER NOT NULL, n INTEGER NOT NULL, pid TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (grp, n))`,
    `CREATE INDEX IF NOT EXISTS group_lines_pid ON group_lines(pid, at)`,
];
FRIENDS_SCHEMA.push(...GROUPS_SCHEMA);

export function d1GroupStore(db: D1Database): GroupStore {
    const membersOf = async (id: number) => (await db.prepare(`SELECT pid FROM group_members WHERE grp = ? ORDER BY at, rowid`).bind(id).all<{ pid: string }>()).results.map((r) => r.pid);
    return {
        groupsOf: async (pid) => {
            const gs = (await db.prepare(`SELECT g.id, g.name, g.owner, COALESCE((SELECT MAX(n) FROM group_lines l WHERE l.grp = g.id), 0) AS last
                FROM friend_groups g JOIN group_members m ON m.grp = g.id WHERE m.pid = ?`).bind(pid).all<{ id: number; name: string; owner: string; last: number }>()).results;
            if (gs.length === 0) return [];
            const ms = (await db.prepare(`SELECT m.grp, p.pid, p.name, p.look FROM group_members m JOIN players p ON p.pid = m.pid
                WHERE m.grp IN (SELECT grp FROM group_members WHERE pid = ?) ORDER BY m.at, m.rowid`).bind(pid).all<P & { grp: number }>()).results;
            return gs.map((g): GroupInfo => ({ id: g.id, name: g.name, owner: g.owner, last: g.last, members: ms.filter((m) => m.grp === g.id).map(person) })).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
        },
        group: async (id) => (await db.prepare(`SELECT id, name, owner FROM friend_groups WHERE id = ?`).bind(id).first<{ id: number; name: string; owner: string }>()) ?? null,
        members: membersOf,
        count: async (pid) => (await db.prepare(`SELECT COUNT(*) AS n FROM group_members WHERE pid = ?`).bind(pid).first<{ n: number }>())?.n ?? 0,
        make: async (name, owner, at) => {
            const r = await db.prepare(`INSERT INTO friend_groups (name, owner, made) VALUES (?, ?, ?) RETURNING id`).bind(name, owner, at).first<{ id: number }>();
            return r!.id;
        },
        join: async (id, pid, at) => { await db.prepare(`INSERT OR IGNORE INTO group_members (grp, pid, at) VALUES (?, ?, ?)`).bind(id, pid, at).run(); },
        leave: async (id, pid) => {
            await db.prepare(`DELETE FROM group_members WHERE grp = ? AND pid = ?`).bind(id, pid).run();
            const left = await membersOf(id);
            if (left.length === 0) {
                await db.batch([db.prepare(`DELETE FROM friend_groups WHERE id = ?`).bind(id), db.prepare(`DELETE FROM group_lines WHERE grp = ?`).bind(id)]);
            } else {
                await db.prepare(`UPDATE friend_groups SET owner = ?1 WHERE id = ?2 AND owner = ?3`).bind(left[0]!, id, pid).run();
            }
        },
        rename: async (id, name) => { await db.prepare(`UPDATE friend_groups SET name = ? WHERE id = ?`).bind(name, id).run(); },
        lines: async (id, after, most, hide) => {
            const r = await db.prepare(`SELECT l.n, l.pid, COALESCE(p.name, '') AS name, l.text, l.at FROM group_lines l LEFT JOIN players p ON p.pid = l.pid
                WHERE l.grp = ? AND l.n > ?`).bind(id, after).all<GroupLine>();
            return r.results.filter((l) => !hide.includes(l.pid)).sort((a, b) => a.n - b.n).slice(-most)
                .map((l): GroupLine => ({ n: l.n, pid: l.pid, name: l.name, text: l.text, at: l.at }));
        },
        said: async (pid, since) => (await db.prepare(`SELECT COUNT(*) AS n FROM group_lines WHERE pid = ? AND at >= ?`).bind(pid, since).first<{ n: number }>())?.n ?? 0,
        say: async (id, pid, text, at) => {
            const r = await db.prepare(`INSERT INTO group_lines (grp, n, pid, text, at) VALUES (?1, COALESCE((SELECT MAX(n) FROM group_lines WHERE grp = ?1), 0) + 1, ?2, ?3, ?4) RETURNING n`)
                .bind(id, pid, text, at).first<{ n: number }>();
            const n = r!.n;
            await db.prepare(`DELETE FROM group_lines WHERE grp = ? AND n <= ?`).bind(id, n - GROUP_LINES).run();
            return n;
        },
    };
}

/** Once a day: lines older than GROUP_KEEP_S; members who are gone and their lines; groups left
 *  empty; a new owner where the old one is gone. */
export async function forgetGroups(db: D1Database, now: number) {
    const gone = (c: string) => `${c} NOT IN (SELECT pid FROM players)`;
    await db.batch([
        db.prepare(`DELETE FROM group_lines WHERE at < ? OR ${gone('pid')}`).bind(now - GROUP_KEEP_S),
        db.prepare(`DELETE FROM group_members WHERE ${gone('pid')}`),
        db.prepare(`DELETE FROM friend_groups WHERE id NOT IN (SELECT grp FROM group_members)`),
        db.prepare(`DELETE FROM group_lines WHERE grp NOT IN (SELECT id FROM friend_groups)`),
        db.prepare(`UPDATE friend_groups SET owner = (SELECT pid FROM group_members m WHERE m.grp = friend_groups.id ORDER BY m.at, m.rowid LIMIT 1)
            WHERE owner NOT IN (SELECT pid FROM group_members m WHERE m.grp = friend_groups.id)`),
    ]);
}
