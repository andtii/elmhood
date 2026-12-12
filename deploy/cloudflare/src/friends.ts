// Friends in D1 (packages/protocol/src/friends.ts has the rules): who is friends with whom, the
// requests and the no's, and who blocks whom, all by public id. Its own tables, made on first use
// next to the players' (players.ts); the daily cron forgets old requests and the rows of players
// who are gone (an account deleted, a guest forgotten).
import type { PlayerKind } from '../../../packages/protocol/src/jointoken.ts';
import { ASK_KEEP_S, type Asking, type Friend, type FriendStore, type Person } from '../../../packages/protocol/src/friends.ts';

export const FRIENDS_SCHEMA = [
    // one row each way, so a player's friends are one index lookup
    `CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, since INTEGER NOT NULL, PRIMARY KEY (a, b))`,
    // a request waiting (no = 0), or a no (no = 1) kept so the same request waits a day
    `CREATE TABLE IF NOT EXISTS friend_asks (src TEXT NOT NULL, dst TEXT NOT NULL, at INTEGER NOT NULL, no INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (src, dst))`,
    `CREATE INDEX IF NOT EXISTS friend_asks_dst ON friend_asks(dst)`,
    `CREATE TABLE IF NOT EXISTS blocks (who TEXT NOT NULL, whom TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, whom))`,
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
        blocked: async (pid) => {
            const r = await db.prepare(`SELECT p.pid, p.name, p.look FROM blocks k JOIN players p ON p.pid = k.whom WHERE k.who = ? ORDER BY p.name`).bind(pid).all<P>();
            return r.results.map(person);
        },
        isFriend: (a, b) => one(`SELECT 1 FROM friends WHERE a = ? AND b = ?`, a, b),
        blocks: (who, whom) => one(`SELECT 1 FROM blocks WHERE who = ? AND whom = ?`, who, whom),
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
                db.prepare(`INSERT OR IGNORE INTO blocks (who, whom, at) VALUES (?, ?, ?)`).bind(who, whom, at),
            ]);
        },
        unblock: async (who, whom) => { await db.prepare(`DELETE FROM blocks WHERE who = ? AND whom = ?`).bind(who, whom).run(); },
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
