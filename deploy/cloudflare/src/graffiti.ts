// The graffiti wall's tags in D1 (packages/protocol/src/graffiti.ts has the rules), by public id. Its
// own table, made on first use; the daily cron forgets those a week old and those of players who are
// gone. The table itself holds that a place has one tag, and that a player makes one a day.
import { TAG_KEEP_S, type TagPart, type TagStore } from '../../../packages/protocol/src/graffiti.ts';
import { onceSchema } from './schema.ts';

export const GRAFFITI_SCHEMA = [
    // slot NULL: taken off the wall (its stencils forgotten), kept so that the day stays used
    `CREATE TABLE IF NOT EXISTS graffiti (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, slot INTEGER UNIQUE, parts TEXT NOT NULL, UNIQUE (pid, day))`,
];
export const ensureGraffitiSchema = onceSchema(GRAFFITI_SCHEMA);

/** Those a week old, and those of players who are gone. */
const old = (db: D1Database, sec: number) => db.prepare(`DELETE FROM graffiti WHERE at <= ? OR pid NOT IN (SELECT pid FROM players)`).bind(sec - TAG_KEEP_S);

export function d1TagStore(db: D1Database): TagStore {
    return {
        async live(sec) {
            const r = await db.prepare(`SELECT g.id, g.pid, p.name, g.at, g.slot, g.parts FROM graffiti g JOIN players p ON p.pid = g.pid WHERE g.slot IS NOT NULL AND g.at > ? ORDER BY g.id`)
                .bind(sec - TAG_KEEP_S).all<{ id: number; pid: string; name: string; at: number; slot: number; parts: string }>();
            return r.results.map((x) => ({ ...x, parts: JSON.parse(x.parts) as TagPart[] }));
        },
        made: async (pid, day) => !!(await db.prepare(`SELECT 1 FROM graffiti WHERE pid = ? AND day = ?`).bind(pid, day).first()),
        async put(t) {
            await old(db, t.at).run();
            return !!(await db.prepare(`INSERT OR IGNORE INTO graffiti (pid, day, at, slot, parts) VALUES (?, ?, ?, ?, ?) RETURNING id`).bind(t.pid, t.day, t.at, t.slot, JSON.stringify(t.parts)).first());
        },
        wipe: async (id) => { await db.prepare(`UPDATE graffiti SET slot = NULL, parts = '[]' WHERE id = ?`).bind(id).run(); },
        of: async (pid) => (await db.prepare(`SELECT at, parts FROM graffiti WHERE pid = ? ORDER BY id`).bind(pid).all<{ at: number; parts: string }>()).results.map((x) => ({ at: x.at, parts: JSON.parse(x.parts) as TagPart[] })),
        forget: async (pid) => { await db.prepare(`DELETE FROM graffiti WHERE pid = ?`).bind(pid).run(); },
    };
}

/** Once a day. */
export async function forgetTags(db: D1Database, nowSec: number): Promise<void> {
    await old(db, nowSec).run();
}
