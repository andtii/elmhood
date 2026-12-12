// The dots on planned wishes in D1 (packages/protocol/src/dots.ts has the rules), by public id. Its
// own table, made on first use next to the players' (players.ts); the daily cron forgets old ones
// and those of players who are gone.
import { DOT_KEEP_S, type DotStore } from '../../../packages/protocol/src/dots.ts';

export const DOTS_SCHEMA = [
    `CREATE TABLE IF NOT EXISTS wish_dots (wish INTEGER NOT NULL, pid TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (wish, pid))`,
    `CREATE INDEX IF NOT EXISTS wish_dots_pid ON wish_dots(pid)`,
];

export async function makeDotsSchema(db: D1Database): Promise<void> {
    await db.batch(DOTS_SCHEMA.map((s) => db.prepare(s)));
}

let ready: Promise<void> | null = null;
/** makeDotsSchema once per Worker isolate (a failure is retried on the next request). */
export function ensureDotsSchema(db: D1Database): Promise<void> {
    ready ??= makeDotsSchema(db).catch((e) => { ready = null; throw e; });
    return ready;
}

export function d1DotStore(db: D1Database): DotStore {
    return {
        counts: async () => {
            const r = await db.prepare(`SELECT d.wish, COUNT(*) AS n FROM wish_dots d JOIN players p ON p.pid = d.pid GROUP BY d.wish`).all<{ wish: number; n: number }>();
            return Object.fromEntries(r.results.map((x) => [x.wish, x.n]));
        },
        mine: async (pid) => (await db.prepare(`SELECT wish FROM wish_dots WHERE pid = ? ORDER BY wish`).bind(pid).all<{ wish: number }>()).results.map((x) => x.wish),
        put: async (pid, wish, at) => { await db.prepare(`INSERT OR IGNORE INTO wish_dots (wish, pid, at) VALUES (?, ?, ?)`).bind(wish, pid, at).run(); },
        remove: async (pid, wish) => { await db.prepare(`DELETE FROM wish_dots WHERE wish = ? AND pid = ?`).bind(wish, pid).run(); },
    };
}

/** Once a day: dots a year old, and those of players who are gone. */
export async function forgetDots(db: D1Database, nowSec: number): Promise<void> {
    await db.batch([
        db.prepare(`DELETE FROM wish_dots WHERE at < ?`).bind(nowSec - DOT_KEEP_S),
        db.prepare(`DELETE FROM wish_dots WHERE pid NOT IN (SELECT pid FROM players)`),
    ]);
}
