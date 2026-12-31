// Players and sessions in D1 (the EU database `elmhood`, binding DB): the PlayerStore behind
// POST /api/join (packages/protocol/src/accounts.ts), and the AccountStore behind /api/account
// (signin.ts): how accounts sign in. Only the Worker reads the database; the game
// server learns who a player is from the join token.
// Schema: docs/design/accounts-and-profiles.md, section 8, and docs/design/sign-in.md.
// Tested against SQLite: tools/scripts/players.test.ts.
import type { PlayerRow, PlayerStore, Role } from '../../../packages/protocol/src/accounts.ts';
import type { AdminRow, AdminStore, Find } from '../../../packages/protocol/src/admin.ts';
import type { LogEntry } from '../../../packages/protocol/src/adminTypes.ts';
import { nameKey } from '../../../packages/protocol/src/names.ts';
import type { AccountStore, Credential, Flow, Via } from '../../../packages/protocol/src/signin.ts';
import type { PlayerKind } from '../../../packages/protocol/src/jointoken.ts';
import type { ReportStore } from '../../../packages/protocol/src/report.ts';
import { REPORT_KEEP_S, type ReportReason, type ReportShown } from '../../../packages/protocol/src/reportTypes.ts';
import { onceSchema } from './schema.ts';

/**
 * The tables, created when missing (idempotent), so a deploy works on a new, empty database
 * without a migration step. A column a table has got since goes in ADDED.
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
    // addresses (hashed) that make no new guests, and ways in to accounts deleted while banned
    `CREATE TABLE IF NOT EXISTS barred (what TEXT PRIMARY KEY, until INTEGER NOT NULL)`,
    // new guests made per address (hashed) and day, for GUEST_DAY_CAP; kept two days
    `CREATE TABLE IF NOT EXISTS guest_days (what TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (what, day))`,
    // what moderators and admins have done (docs/design/admin.md); kept a year
    `CREATE TABLE IF NOT EXISTS staff_log (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        at          INTEGER NOT NULL,
        by_pid      TEXT NOT NULL,
        by_name     TEXT NOT NULL,
        act         TEXT NOT NULL,
        pid         TEXT NOT NULL,
        name        TEXT NOT NULL,
        detail      TEXT NOT NULL
    )`,
    // what load tests came to (docs/design/load-test.md): the report as text, nothing about a player
    `CREATE TABLE IF NOT EXISTS load_runs (id TEXT PRIMARY KEY, started INTEGER NOT NULL, text TEXT NOT NULL)`,
    // whom a player blocks, or (mute = 1, in ADDED) only doesn't hear: by public id; the friends'
    // rules read and write it (friends.ts)
    `CREATE TABLE IF NOT EXISTS blocks (who TEXT NOT NULL, whom TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, whom))`,
    // reports about players (packages/protocol/src/report.ts); reporter NULL once they deleted their
    // account; nearby: a JSON array of public ids; kept a year
    `CREATE TABLE IF NOT EXISTS reports (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        reporter    TEXT,
        target      TEXT NOT NULL,
        reason      TEXT NOT NULL,
        note        TEXT NOT NULL,
        nearby      TEXT NOT NULL,
        at          INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS reports_reporter ON reports(reporter, at)`,
];

/** Columns that tables have got since they were first made. */
const ADDED: [table: string, column: string, type: string][] = [
    ['players', 'role', `TEXT NOT NULL DEFAULT ''`],
    ['players', 'banned_why', `TEXT NOT NULL DEFAULT ''`],
    ['players', 'banned_by', `TEXT NOT NULL DEFAULT ''`],
    ['players', 'name_refused', `TEXT NOT NULL DEFAULT ''`],
    ['players', 'owner', `INTEGER NOT NULL DEFAULT 0`],
    // the animal only they may have along (set-pet.sh)
    ['players', 'own_pet', `TEXT NOT NULL DEFAULT ''`],
    ['sessions', 'via', `TEXT NOT NULL DEFAULT ''`],
    ['blocks', 'mute', `INTEGER NOT NULL DEFAULT 0`],
];

/** The tables as they should be, whatever was there before. */
export async function makeSchema(db: D1Database): Promise<void> {
    await db.batch(SCHEMA.map((s) => db.prepare(s)));
    const have = new Set<string>();
    for (const table of new Set(ADDED.map(([t]) => t))) {
        const r = await db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all<{ name: string }>();
        for (const c of r.results) have.add(`${table}.${c.name}`);
    }
    for (const [table, column, type] of ADDED) {
        if (have.has(`${table}.${column}`)) continue;
        try { await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run(); } catch (e) {
            // another isolate was first
            if (!(e as Error).message.includes('duplicate column')) throw e;
        }
    }
}

/** Counts a new guest from `what` (an address's key) on `day` and returns that day's count. */
export async function newGuestToday(db: D1Database, what: string, day: number): Promise<number> {
    const row = await db.prepare(`INSERT INTO guest_days (what, day, n) VALUES (?, ?, 1) ON CONFLICT (what, day) DO UPDATE SET n = n + 1 RETURNING n`).bind(what, day).first<{ n: number }>();
    return row?.n ?? 1;
}

/** makeSchema once per Worker isolate (a failure is retried on the next request). */
export const ensureSchema = onceSchema(makeSchema);

/** Writes a load test's report down; the newest `kept` stay. `started`: epoch ms. */
export async function keepRun(db: D1Database, id: string, started: number, text: string, kept: number): Promise<void> {
    await db.batch([
        db.prepare(`INSERT OR REPLACE INTO load_runs (id, started, text) VALUES (?, ?, ?)`).bind(id, started, text),
        db.prepare(`DELETE FROM load_runs WHERE id NOT IN (SELECT id FROM load_runs ORDER BY started DESC LIMIT ?)`).bind(kept),
    ]);
}

const PLAYER = ['id', 'pid', 'kind', 'name', 'name_key', 'look', 'banned_until', 'banned_why', 'banned_by', 'role', 'name_refused', 'owner', 'own_pet'].map((c) => `p.${c}`).join(', ');
type Row = { id: string; pid: string; kind: PlayerKind; name: string; name_key: string; look: string; banned_until: number | null; banned_why: string; banned_by: string; role: Role; name_refused: string; owner: number; own_pet: string };
const toPlayer = (r: Row): PlayerRow => ({
    id: r.id, pid: r.pid, kind: r.kind, name: r.name, nameKey: r.name_key, look: r.look ?? '', bannedUntil: r.banned_until,
    bannedWhy: r.banned_why, bannedBy: r.banned_by, role: r.role, nameRefused: r.name_refused, owner: !!r.owner, ownPet: r.own_pet,
});

export function d1PlayerStore(db: D1Database): PlayerStore {
    return {
        async bySession(hash) {
            const r = await db.prepare(
                `SELECT ${PLAYER} FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.id_hash = ?`,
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
        async bar(what, until) {
            await db.prepare(`INSERT INTO barred (what, until) VALUES (?, ?) ON CONFLICT (what) DO UPDATE SET until = MAX(until, excluded.until)`).bind(what, until).run();
        },
        async isBarred(what, now) {
            return (await db.prepare(`SELECT 1 AS x FROM barred WHERE what = ? AND until > ?`).bind(what, now).first()) != null;
        },
    };
}

type CredentialRow = { id: string; player_id: string; type: Credential['type']; label: string; public_key: string; counter: number; transports: string; created: number; last_used: number };
const toCredential = (r: CredentialRow): Credential => ({
    id: r.id, playerId: r.player_id, type: r.type, label: r.label, publicKey: r.public_key, counter: r.counter,
    transports: r.transports ? r.transports.split(',') : [], created: r.created, lastUsed: r.last_used,
});
const DAY = 24 * 3600;

/** Which of the two was somebody else's already. */
function taken(e: Error): 'name taken' | 'credential taken' {
    if (e.message.includes('players.name_key')) return 'name taken';
    if (e.message.includes('credentials.id')) return 'credential taken';
    throw e;
}

export function d1AccountStore(db: D1Database): AccountStore {
    const insert = (c: Credential) => db.prepare(`INSERT INTO credentials (id, player_id, type, label, public_key, counter, transports, created, last_used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(c.id, c.playerId, c.type, c.label, c.publicKey, c.counter, c.transports.join(','), c.created, c.lastUsed);
    const players = d1PlayerStore(db);
    return {
        ...players,
        async session(hash) {
            const p = await players.bySession(hash);
            const s = p && await db.prepare(`SELECT created, via FROM sessions WHERE id_hash = ?`).bind(hash).first<{ created: number; via: Via }>();
            return p && s ? { player: p, since: s.created, via: s.via } : null;
        },
        async addSession(playerId, hash, now, via) {
            await db.prepare(`INSERT INTO sessions (id_hash, player_id, created, last_seen, via) VALUES (?, ?, ?, ?, ?)`).bind(hash, playerId, now, now, via).run();
        },
        async dropSession(hash) {
            await db.prepare(`DELETE FROM sessions WHERE id_hash = ?`).bind(hash).run();
        },
        async player(id) {
            const r = await db.prepare(`SELECT ${PLAYER} FROM players p WHERE id = ?`).bind(id).first<Row>();
            return r ? toPlayer(r) : null;
        },
        async makeAccount(id, name, nameKey, c) {
            // a batch is a transaction: both or neither
            try {
                await db.batch([db.prepare(`UPDATE players SET kind = 'account', name = ?, name_key = ? WHERE id = ?`).bind(name, nameKey, id), insert(c)]);
                return 'ok';
            } catch (e) {
                return taken(e as Error);
            }
        },
        async newAccount(p, c, hash, now, via) {
            try {
                await db.batch([
                    db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, 'account', ?, ?, ?, ?, ?, ?)`).bind(p.id, p.pid, p.name, p.nameKey, now, p.look, now, now),
                    db.prepare(`INSERT INTO sessions (id_hash, player_id, created, last_seen, via) VALUES (?, ?, ?, ?, ?)`).bind(hash, p.id, now, now, via),
                    insert(c),
                ]);
                return 'ok';
            } catch (e) {
                return taken(e as Error);
            }
        },
        async removePlayer(id) {
            const pid = `(SELECT pid FROM players WHERE id = ?)`;
            await db.batch([
                // their own blocks and mutes go at once; reports they made stay without them
                db.prepare(`DELETE FROM blocks WHERE who = ${pid}`).bind(id),
                db.prepare(`UPDATE reports SET reporter = NULL WHERE reporter = ${pid}`).bind(id),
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
        async flowState(id) {
            const f = await db.prepare(`SELECT ended, expires FROM flows WHERE id = ?`).bind(id).first<{ ended: number; expires: number }>();
            return f ? { ended: !!f.ended, expires: f.expires } : null;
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

/** What the admin page reads and does (packages/protocol/src/admin.ts). */
export function d1AdminStore(db: D1Database): AdminStore {
    const { session, credentialsOf } = d1AccountStore(db);
    const entry = (l: LogEntry) => db.prepare(`INSERT INTO staff_log (at, by_pid, by_name, act, pid, name, detail) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(l.at, l.byPid, l.byName, l.act, l.pid, l.name, l.detail);
    const where = (what: Find): [sql: string, ...args: (string | number)[]] => {
        // no name key: a text of nothing but signs, which is in every name
        if ('text' in what) return [`p.pid = ?1 OR (?2 <> '' AND instr(p.name_key, ?2) > 0)`, what.text, nameKey(what.text)];
        if ('pids' in what) return [`p.pid IN (SELECT value FROM json_each(?1))`, JSON.stringify(what.pids)];
        if ('staff' in what) return [`p.role <> ''`];
        return [`p.banned_until > ?1`, what.bannedAt];
    };
    return {
        session, credentialsOf,
        async find(what) {
            const [sql, ...args] = where(what);
            const r = await db.prepare(`SELECT ${PLAYER}, p.last_seen FROM players p WHERE ${sql} ORDER BY p.last_seen DESC, p.pid LIMIT 50`).bind(...args).all<Row & { last_seen: number }>();
            return r.results.map((x): AdminRow => ({ ...toPlayer(x), lastSeen: x.last_seen }));
        },
        async ban(id, until, by, why, log) {
            await db.batch([db.prepare(`UPDATE players SET banned_until = ?, banned_by = ?, banned_why = ? WHERE id = ?`).bind(until, by, why, id), entry(log)]);
        },
        async giveRole(id, role, log) {
            await db.batch([db.prepare(`UPDATE players SET role = ? WHERE id = ?`).bind(role, id), entry(log)]);
        },
        async renameBy(id, name, key, refused, log) {
            try {
                await db.batch([db.prepare(`UPDATE players SET name = ?, name_key = ?, name_changed = ?, name_refused = ? WHERE id = ?`).bind(name, key, log.at, refused, id), entry(log)]);
                return true;
            } catch (e) {
                if ((e as Error).message.includes('players.name_key')) return false;
                throw e;
            }
        },
        async addLog(log) { await entry(log).run(); },
        async logs(n) {
            const r = await db.prepare(`SELECT * FROM staff_log ORDER BY id DESC LIMIT ?`).bind(n).all<{ at: number; by_pid: string; by_name: string; act: LogEntry['act']; pid: string; name: string; detail: string }>();
            return r.results.map((x) => ({ at: x.at, byPid: x.by_pid, byName: x.by_name, act: x.act, pid: x.pid, name: x.name, detail: x.detail }));
        },
    };
}

/** What the privacy page (packages/protocol/src/privacy.ts) promises goes away: guests who haven't
 *  been here for 90 days, sessions unused for a year, yesterday's sign-ins, bars that are over, and
 *  what staff did and reports made more than a year ago. Once a day (cron). */
export async function forgetOld(db: D1Database, now: number) {
    const away = `SELECT id FROM players WHERE kind = 'guest' AND last_seen < ?1 AND (banned_until IS NULL OR banned_until < ?2)`;
    await db.batch([
        db.prepare(`DELETE FROM sessions WHERE player_id IN (${away})`).bind(now - 90 * DAY, now),
        db.prepare(`DELETE FROM players WHERE id IN (${away})`).bind(now - 90 * DAY, now),
        db.prepare(`DELETE FROM sessions WHERE last_seen < ?`).bind(now - 365 * DAY),
        db.prepare(`DELETE FROM flows WHERE created <= ?`).bind(now - DAY),
        db.prepare(`DELETE FROM barred WHERE until <= ?`).bind(now),
        db.prepare(`DELETE FROM guest_days WHERE day < ?`).bind(Math.floor(now / DAY) - 1),
        db.prepare(`DELETE FROM staff_log WHERE at < ?`).bind(now - 365 * DAY),
        db.prepare(`DELETE FROM reports WHERE at < ?`).bind(now - REPORT_KEEP_S),
    ]);
}

/** Reports about players (packages/protocol/src/report.ts). */
export function d1ReportStore(db: D1Database): ReportStore {
    type R = { id: number; reporter: string | null; target: string; reason: ReportReason; note: string; nearby: string; at: number; reporter_name: string | null; target_name: string | null };
    return {
        known: async (pid) => !!(await db.prepare(`SELECT 1 FROM players WHERE pid = ?`).bind(pid).first()),
        countSince: async (reporter, since) => (await db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND at >= ?`).bind(reporter, since).first<{ n: number }>())?.n ?? 0,
        async add(r) {
            await db.prepare(`INSERT INTO reports (reporter, target, reason, note, nearby, at) VALUES (?, ?, ?, ?, ?, ?)`).bind(r.reporter, r.target, r.reason, r.note, JSON.stringify(r.nearby), r.at).run();
        },
        async list(n) {
            const r = await db.prepare(`SELECT r.*, a.name AS reporter_name, b.name AS target_name FROM reports r
                LEFT JOIN players a ON a.pid = r.reporter LEFT JOIN players b ON b.pid = r.target ORDER BY r.id DESC LIMIT ?`).bind(n).all<R>();
            return r.results.map((x): ReportShown => ({
                id: x.id, at: x.at, reason: x.reason, note: x.note, nearby: JSON.parse(x.nearby) as string[],
                reporter: x.reporter, reporterName: x.reporter_name ?? '', target: x.target, targetName: x.target_name ?? '',
            }));
        },
    };
}
