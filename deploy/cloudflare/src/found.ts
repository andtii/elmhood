// Who has found the secret place in the wood, in D1 (packages/protocol/src/found.ts has the rules), by public id, in the order they
// came. Its own table, made on first use next to the players' (players.ts). A player who is gone still counts, but the daily cron
// forgets who it was.
import type { FoundStore } from '../../../packages/protocol/src/found.ts';
import { onceSchema } from './schema.ts';

export const FOUND_SCHEMA = [`CREATE TABLE IF NOT EXISTS found (n INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT UNIQUE, at INTEGER NOT NULL)`];

/** Once per Worker isolate (a failure is retried on the next request). */
export const ensureFoundSchema = onceSchema(FOUND_SCHEMA);

export function d1FoundStore(db: D1Database): FoundStore {
    return {
        count: async () => (await db.prepare(`SELECT COUNT(*) AS n FROM found`).first<{ n: number }>())?.n ?? 0,
        mine: async (pid) => (await db.prepare(`SELECT COUNT(*) AS n FROM found WHERE n <= (SELECT n FROM found WHERE pid = ?)`).bind(pid).first<{ n: number }>())?.n ?? 0,
        put: async (pid, at) => { await db.prepare(`INSERT OR IGNORE INTO found (pid, at) VALUES (?, ?)`).bind(pid, at).run(); },
    };
}

/** Once a day: who they were who are players no more. They still count. */
export async function forgetFound(db: D1Database): Promise<void> {
    await db.prepare(`UPDATE found SET pid = NULL WHERE pid IS NOT NULL AND pid NOT IN (SELECT pid FROM players)`).run();
}
