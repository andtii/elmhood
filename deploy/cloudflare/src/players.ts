// Players and sessions in D1 (the EU database `elmhood`, binding DB): the PlayerStore behind
// POST /api/join (packages/protocol/src/accounts.ts), and the AccountStore behind /api/account
// (signin.ts): how accounts sign in. Only the Worker reads the database; the game
// server learns who a player is from the join token.
// Schema: docs/design/accounts-and-profiles.md, section 8, and docs/design/sign-in.md.
// Tested against SQLite: tools/scripts/players.test.ts.
import type { PlayerRow, PlayerStore } from '../../../packages/protocol/src/accounts.ts';
import type { AccountStore, Credential, Flow } from '../../../packages/protocol/src/signin.ts';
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
    // how an account signs in; public_key, counter and transports are a passkey's
    `CREATE TABLE IF NOT EXISTS credentials (
        id          TEXT PRIMARY KEY,
        player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        type        TEXT NOT NULL,
        label       TEXT NOT NULL,
        public_key  TEXT NOT NULL,
        counter     INTEGER NOT NULL,
        transports  TEXT NOT NULL,
        created     INTEGER NOT NULL,
        last_used   INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS credentials_player ON credentials(player_id)`,
    // sign-ins under way; kept a day, to count the mails sent
    `CREATE TABLE IF NOT EXISTS flows (
        id          TEXT PRIMARY KEY,
        kind        TEXT NOT NULL,
        subject     TEXT NOT NULL,
        data        TEXT NOT NULL,
        tries       INTEGER NOT NULL DEFAULT 0,
        ended       INTEGER NOT NULL DEFAULT 0,
        created     INTEGER NOT NULL,
        expires     INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS flows_created ON flows(created)`,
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

type CredentialRow = { id: string; player_id: string; type: Credential['type']; label: string; public_key: string; counter: number; transports: string; created: number; last_used: number };
const toCredential = (r: CredentialRow): Credential => ({
    id: r.id, playerId: r.player_id, type: r.type, label: r.label, publicKey: r.public_key, counter: r.counter,
    transports: r.transports ? r.transports.split(',') : [], created: r.created, lastUsed: r.last_used,
});
const PLAYER = 'id, pid, kind, name, name_key, look, banned_until';
const DAY = 24 * 3600;

export function d1AccountStore(db: D1Database): AccountStore {
    const insert = (c: Credential) => db.prepare(`INSERT INTO credentials (id, player_id, type, label, public_key, counter, transports, created, last_used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(c.id, c.playerId, c.type, c.label, c.publicKey, c.counter, c.transports.join(','), c.created, c.lastUsed);
    const players = d1PlayerStore(db);
    return {
        ...players,
        async session(hash) {
            const p = await players.bySession(hash);
            const s = p && await db.prepare(`SELECT created FROM sessions WHERE id_hash = ?`).bind(hash).first<{ created: number }>();
            return p && s ? { player: p, since: s.created } : null;
        },
        async addSession(playerId, hash, now) {
            await db.prepare(`INSERT INTO sessions (id_hash, player_id, created, last_seen) VALUES (?, ?, ?, ?)`).bind(hash, playerId, now, now).run();
        },
        async dropSession(hash) {
            await db.prepare(`DELETE FROM sessions WHERE id_hash = ?`).bind(hash).run();
        },
        async player(id) {
            const r = await db.prepare(`SELECT ${PLAYER} FROM players WHERE id = ?`).bind(id).first<Row>();
            return r ? toPlayer(r) : null;
        },
        async makeAccount(id, name, nameKey, c) {
            // a batch is a transaction: both or neither
            try {
                await db.batch([db.prepare(`UPDATE players SET kind = 'account', name = ?, name_key = ? WHERE id = ?`).bind(name, nameKey, id), insert(c)]);
                return 'ok';
            } catch (e) {
                const why = (e as Error).message;
                if (why.includes('players.name_key')) return 'name taken';
                if (why.includes('credentials.id')) return 'credential taken';
                throw e;
            }
        },
        async removePlayer(id) {
            await db.batch([
                db.prepare(`DELETE FROM credentials WHERE player_id = ?`).bind(id),
                db.prepare(`DELETE FROM sessions WHERE player_id = ?`).bind(id),
                db.prepare(`DELETE FROM players WHERE id = ?`).bind(id),
            ]);
        },
        async credential(id) {
            const r = await db.prepare(`SELECT * FROM credentials WHERE id = ?`).bind(id).first<CredentialRow>();
            return r ? toCredential(r) : null;
        },
        async credentialsOf(playerId) {
            const r = await db.prepare(`SELECT * FROM credentials WHERE player_id = ? ORDER BY created, rowid`).bind(playerId).all<CredentialRow>();
            return r.results.map(toCredential);
        },
        async addCredential(c) {
            try { await insert(c).run(); return true; } catch (e) {
                if ((e as Error).message.includes('credentials.id')) return false;
                throw e;
            }
        },
        async useCredential(id, counter, now) {
            await db.prepare(`UPDATE credentials SET counter = ?, last_used = ? WHERE id = ?`).bind(counter, now, id).run();
        },
        async dropCredential(id) {
            await db.prepare(`DELETE FROM credentials WHERE id = ?`).bind(id).run();
        },
        async sessionsOf(playerId) {
            const r = await db.prepare(`SELECT created, last_seen FROM sessions WHERE player_id = ?`).bind(playerId).all<{ created: number; last_seen: number }>();
            return r.results.map((s) => ({ created: s.created, lastSeen: s.last_seen }));
        },
        async addFlow(f) {
            await db.batch([
                db.prepare(`DELETE FROM flows WHERE created <= ?`).bind(f.created - DAY),
                db.prepare(`INSERT INTO flows (id, kind, subject, data, created, expires) VALUES (?, ?, ?, ?, ?, ?)`).bind(f.id, f.kind, f.subject, f.data, f.created, f.expires),
            ]);
        },
        async tryFlow(id, kind, maxTries, now) {
            return await db.prepare(
                `UPDATE flows SET tries = tries + 1 WHERE id = ? AND kind = ? AND ended = 0 AND expires > ? AND tries < ? RETURNING id, kind, subject, data, created, expires`,
            ).bind(id, kind, now, maxTries).first<Flow>();
        },
        async endFlow(id) {
            return (await db.prepare(`UPDATE flows SET ended = 1 WHERE id = ? AND ended = 0 RETURNING id`).bind(id).first()) != null;
        },
        async mailsSince(address, since) {
            const q = address === null
                ? db.prepare(`SELECT COUNT(*) AS n FROM flows WHERE kind = 'mail' AND created > ?`).bind(since)
                : db.prepare(`SELECT COUNT(*) AS n FROM flows WHERE kind = 'mail' AND created > ? AND subject = ?`).bind(since, address);
            return (await q.first<{ n: number }>())?.n ?? 0;
        },
    };
}

/** What the privacy page (packages/protocol/src/privacy.ts) promises goes away: guests who haven't
 *  been here for 90 days, sessions unused for a year, yesterday's sign-ins. Once a day (cron). */
export async function forgetOld(db: D1Database, now: number) {
    const away = `SELECT id FROM players WHERE kind = 'guest' AND last_seen < ?1 AND (banned_until IS NULL OR banned_until < ?2)`;
    await db.batch([
        db.prepare(`DELETE FROM sessions WHERE player_id IN (${away})`).bind(now - 90 * DAY, now),
        db.prepare(`DELETE FROM players WHERE id IN (${away})`).bind(now - 90 * DAY, now),
        db.prepare(`DELETE FROM sessions WHERE last_seen < ?`).bind(now - 365 * DAY),
        db.prepare(`DELETE FROM flows WHERE created <= ?`).bind(now - DAY),
    ]);
}
