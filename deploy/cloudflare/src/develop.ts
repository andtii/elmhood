// The develop board's own parts in the Worker (the rules are packages/protocol/src/develop.ts): who an
// issue is assigned to, in D1 next to the players (players.ts). The daily cron forgets assignments of players who are gone, and those of
// players who are no longer admins.
import type { Assignment, DevelopStore } from '../../../packages/protocol/src/develop.ts';

export const DEVELOP_SCHEMA = [
    `CREATE TABLE IF NOT EXISTS develop_tasks (n INTEGER PRIMARY KEY, pid TEXT NOT NULL, title TEXT NOT NULL, by_name TEXT NOT NULL, at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)`,
    `CREATE INDEX IF NOT EXISTS develop_tasks_pid ON develop_tasks(pid)`,
];

let ready: Promise<void> | null = null;
/** The table, once per Worker isolate (a failure is retried on the next request). */
export function ensureDevelopSchema(db: D1Database): Promise<void> {
    ready ??= db.batch(DEVELOP_SCHEMA.map((s) => db.prepare(s))).then(() => undefined).catch((e) => { ready = null; throw e; });
    return ready;
}

type Row = { n: number; pid: string; title: string; by_name: string; at: number; seen: number };
const toTask = (r: Row): Assignment => ({ n: r.n, pid: r.pid, title: r.title, by: r.by_name, at: r.at, seen: r.seen === 1 });

export function d1Assignments(db: D1Database): Pick<DevelopStore, 'assignments' | 'assign' | 'unseen' | 'seen'> {
    return {
        assignments: async () => (await db.prepare(`SELECT * FROM develop_tasks`).all<Row>()).results.map(toTask),
        async assign(n, a) {
            if (!a) { await db.prepare(`DELETE FROM develop_tasks WHERE n = ?`).bind(n).run(); return; }
            await db.prepare(`INSERT OR REPLACE INTO develop_tasks (n, pid, title, by_name, at, seen) VALUES (?, ?, ?, ?, ?, ?)`).bind(n, a.pid, a.title, a.by, a.at, a.seen ? 1 : 0).run();
        },
        unseen: async (pid) => (await db.prepare(`SELECT * FROM develop_tasks WHERE pid = ? AND seen = 0 ORDER BY at`).bind(pid).all<Row>()).results.map(toTask),
        async seen(pid, n) { await db.prepare(`UPDATE develop_tasks SET seen = 1 WHERE pid = ? AND n = ?`).bind(pid, n).run(); },
    };
}

/** Once a day: assignments of players who are gone or no longer admins. */
export async function forgetTasks(db: D1Database): Promise<void> {
    await db.prepare(`DELETE FROM develop_tasks WHERE pid NOT IN (SELECT pid FROM players WHERE role = 'admin')`).run();
}
