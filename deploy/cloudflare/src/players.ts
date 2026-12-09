// Players and sessions in D1 (the EU database `elmhood`, binding DB): the PlayerStore behind
// POST /api/join (packages/protocol/src/accounts.ts). Only the Worker reads the database; the game
// server learns who a player is from the join token.
// Schema: docs/design/accounts-and-profiles.md, section 8 (stage 1: players and sessions).
import type { PlayerRow, PlayerStore } from '../../../packages/protocol/src/accounts.ts';
import type { PlayerKind } from '../../../packages/protocol/src/jointoken.ts';

/**
 * The tables, created when missing (idempotent), so a deploy works on a new, empty database
 * without a migration step. A later stage that changes a table adds its own ALTER here.
 */
export const SCHEMA = [
    `CREATE TABLE IF NOT EXISTS players (
        id            TEXT PRIMARY KEY,
        pid           TEXT NOT NULL UNIQUE,
        kind          TEXT NOT NULL CHECK (kind IN ('guest','account')),
        name          TEXT NOT NULL,
        name_key      TEXT NOT NULL,
        name_changed  INTEGER NOT NULL,
        look          TEXT NOT NULL DEFAULT '',
        voice_ok      INTEGER NOT NULL DEFAULT 0,
        banned_until  INTEGER,
        created       INTEGER NOT NULL,
        last_seen     INTEGER NOT NULL
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS players_account_name ON players(name_key) WHERE kind = 'account'`,
    `CREATE INDEX IF NOT EXISTS players_last_seen ON players(last_seen) WHERE kind = 'guest'`,
    `CREATE TABLE IF NOT EXISTS sessions (
        id_hash     TEXT PRIMARY KEY,
        player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        created     INTEGER NOT NULL,
        last_seen   INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS sessions_player ON sessions(player_id)`,
];

let ready: Promise<void> | null = null;

/** Creates the tables once per Worker isolate (a failure is retried on the next request). */
export function ensureSchema(db: D1Database): Promise<void> {
    ready ??= db.batch(SCHEMA.map((s) => db.prepare(s))).then(() => undefined).catch((e) => { ready = null; throw e; });
    return ready;
}

type Row = { id: string; pid: string; kind: PlayerKind; name: string; name_key: string; look: string; banned_until: number | null };
const toPlayer = (r: Row): PlayerRow => ({ id: r.id, pid: r.pid, kind: r.kind, name: r.name, nameKey: r.name_key, look: r.look ?? '', bannedUntil: r.banned_until });

export function d1PlayerStore(db: D1Database): PlayerStore {
    return {
        async bySession(hash) {
            const r = await db.prepare(
                `SELECT p.id, p.pid, p.kind, p.name, p.name_key, p.look, p.banned_until FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.id_hash = ?`,
            ).bind(hash).first<Row>();
            return r ? toPlayer(r) : null;
        },
        async create(p, hash, now) {
            await db.batch([
                db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
                    .bind(p.id, p.pid, p.kind, p.name, p.nameKey, now, p.look, now, now),
                db.prepare(`INSERT INTO sessions (id_hash, player_id, created, last_seen) VALUES (?, ?, ?, ?)`).bind(hash, p.id, now, now),
            ]);
        },
        async rename(id, name, nameKey, now) {
            await db.prepare(`UPDATE players SET name = ?, name_key = ?, name_changed = ? WHERE id = ?`).bind(name, nameKey, now, id).run();
        },
        async setLook(id, look) {
            await db.prepare(`UPDATE players SET look = ? WHERE id = ?`).bind(look, id).run();
        },
        async seen(id, hash, now) {
            await db.batch([
                db.prepare(`UPDATE players SET last_seen = ? WHERE id = ?`).bind(now, id),
                db.prepare(`UPDATE sessions SET last_seen = ? WHERE id_hash = ?`).bind(now, hash),
            ]);
        },
        async accountHasName(nameKey, exceptId) {
            const r = await db.prepare(`SELECT 1 AS x FROM players WHERE kind = 'account' AND name_key = ? AND id <> ? LIMIT 1`).bind(nameKey, exceptId).first();
            return r != null;
        },
    };
}
