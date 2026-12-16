// As much of Cloudflare's D1 as the Worker uses, on node's own SQLite: for the tests of its stores.
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { d1AccountStore } from '../../deploy/cloudflare/src/players.ts';

/** What the Worker's stores take (the type isn't exported by name). */
type D1 = Parameters<typeof d1AccountStore>[0];

export function d1(db: DatabaseSync): D1 {
    const prepare = (sql: string) => {
        let args: SQLInputValue[] = [];
        const st = {
            bind: (...a: SQLInputValue[]) => { args = a; return st; },
            first: async () => db.prepare(sql).get(...args) ?? null,
            all: async () => ({ results: db.prepare(sql).all(...args) }),
            run: async () => db.prepare(sql).run(...args),
        };
        return st;
    };
    // all of them or none, as D1's
    const batch = async (list: ReturnType<typeof prepare>[]) => {
        db.exec('BEGIN');
        try { for (const s of list) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    };
    return { prepare, batch } as unknown as D1;
}
