// The Worker's players and accounts (deploy/cloudflare/src/players.ts) on a real SQLite, as D1 is
// one: the same steps on it and on the store the other tests use must come out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { d1AccountStore, forgetOld, SCHEMA } from '../../deploy/cloudflare/src/players.ts';
import { memoryAccountStore, type AccountStore, type Credential } from '../../packages/protocol/src/signin.ts';
import type { PlayerRow } from '../../packages/protocol/src/accounts.ts';

const NOW = 1_800_000_000;
const DAY = 24 * 3600;

/** As much of D1 as the Worker uses. */
function d1(db: DatabaseSync) {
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
    const batch = async (list: ReturnType<typeof prepare>[]) => {
        db.exec('BEGIN');
        try { for (const s of list) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    };
    return { prepare, batch } as unknown as Parameters<typeof d1AccountStore>[0];
}
function sqlite() {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const s of SCHEMA) db.exec(s);
    return db;
}

const player = (id: string, name: string): PlayerRow => ({ id, pid: `p_${id}`, kind: 'guest', name, nameKey: name.toLowerCase(), look: '', bannedUntil: null });
const cred = (id: string, playerId: string, more: Partial<Credential> = {}): Credential => ({ id, playerId, type: 'email', label: id, publicKey: '', counter: 0, transports: [], created: NOW, lastUsed: NOW, ...more });

async function story(s: AccountStore): Promise<unknown[]> {
    const out: unknown[] = [];
    const say = async (x: Promise<unknown>) => { out.push(await x); };
    await s.create(player('a', 'Anna'), 'ha', NOW);
    await s.create(player('b', 'Anna'), 'hb', NOW);
    await say(s.session('ha'));
    await say(s.session('nope'));
    await say(s.makeAccount('a', 'Anna', 'anna', cred('email:a', 'a')));
    await say(s.makeAccount('b', 'Anna', 'anna', cred('email:b', 'b')));
    // neither half of it happened
    await say(s.player('b'));
    await say(s.credential('email:b'));
    await say(s.makeAccount('b', 'Anna 2', 'anna2', cred('email:a', 'b')));
    await say(s.player('b'));
    await say(s.makeAccount('b', 'Anna 2', 'anna2', cred('email:b', 'b')));
    await say(s.accountHasName('anna', 'b'));
    await say(s.accountHasName('anna', 'a'));
    await say(s.addCredential(cred('passkey:x', 'a', { type: 'passkey', label: 'Mac', publicKey: 'pk', transports: ['internal', 'hybrid'] })));
    await say(s.addCredential(cred('passkey:x', 'b')));
    await s.useCredential('passkey:x', 7, NOW + 5);
    await say(s.credentialsOf('a'));
    await say(s.credential('passkey:x'));
    await s.addSession('a', 'ha2', NOW + 10);
    await s.dropSession('ha');
    await say(s.sessionsOf('a'));
    await say(s.session('ha'));
    await say(s.session('ha2'));
    // sign-ins under way
    await s.addFlow({ id: 'f', kind: 'mail', subject: 'a@b.se', data: '{"x":1}', created: NOW, expires: NOW + 600 });
    await say(s.tryFlow('f', 'passkey', 2, NOW));
    await say(s.tryFlow('f', 'mail', 2, NOW + 600));
    for (let i = 0; i < 3; i++) out.push((await s.tryFlow('f', 'mail', 2, NOW))?.data ?? null);
    await say(s.tryFlow('f', 'mail', 9, NOW).then((f) => f?.subject));
    await say(s.endFlow('f'));
    await say(s.endFlow('f'));
    await say(s.tryFlow('f', 'mail', 9, NOW));
    await s.addFlow({ id: 'g', kind: 'google', subject: '', data: '{}', created: NOW + 1, expires: NOW + 601 });
    for (const [to, since] of [['a@b.se', NOW - 1], ['a@b.se', NOW], ['c@d.se', NOW - 1], [null, NOW - 1]] as const) await say(s.mailsSince(to, since));
    await s.addFlow({ id: 'h', kind: 'google', subject: '', data: '{}', created: NOW + DAY, expires: NOW + DAY + 600 });
    await say(s.mailsSince(null, 0));
    // gone
    await s.dropCredential('passkey:x');
    await say(s.credentialsOf('a'));
    await s.removePlayer('a');
    await say(s.player('a'));
    await say(s.credential('email:a'));
    await say(s.session('ha2'));
    await say(s.player('b'));
    return out;
}

test('D1 and memory tell the same story', async () => {
    const plain = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'tries' || k === 'ended' ? undefined : v ?? null))) as unknown;
    const want = await story(memoryAccountStore()), got = await story(d1AccountStore(d1(sqlite())));
    for (let i = 0; i < want.length; i++) assert.deepEqual(plain(got[i]), plain(want[i]), `step ${i}`);
    assert.equal(got.length, want.length);
});

test('what the privacy page promises goes away, goes away', async () => {
    const db = sqlite(), s = d1AccountStore(d1(db));
    await s.create(player('old', 'Old'), 'h-old', NOW - 91 * DAY);
    await s.create(player('new', 'New'), 'h-new', NOW - 89 * DAY);
    await s.create(player('acc', 'Acc'), 'h-acc', NOW - 400 * DAY);
    await s.makeAccount('acc', 'Acc', 'acc', cred('email:acc', 'acc'));
    await s.create({ ...player('ban', 'Ban') }, 'h-ban', NOW - 91 * DAY);
    db.exec(`UPDATE players SET banned_until = ${NOW + 1000} WHERE id = 'ban'`);
    await s.addFlow({ id: 'f', kind: 'mail', subject: 'a@b.se', data: '', created: NOW - DAY, expires: NOW });
    await forgetOld(d1(db), NOW);
    assert.equal(await s.player('old'), null);
    assert.ok(await s.session('h-new'));
    // an account stays, signed out on the device unused for a year; a ban outlasts the absence
    assert.ok(await s.player('acc'));
    assert.equal(await s.session('h-acc'), null);
    assert.ok(await s.player('ban'));
    assert.equal(await s.mailsSince(null, 0), 0);
});
