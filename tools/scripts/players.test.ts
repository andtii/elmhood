// The Worker's players and accounts (deploy/cloudflare/src/players.ts) on a real SQLite, as D1 is
// one: the same steps on it and on the store the other tests use must come out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { d1AccountStore, d1AdminStore, d1ReportStore, forgetOld, keepRun, makeSchema, newGuestToday } from '../../deploy/cloudflare/src/players.ts';
import { d1FriendStore, makeFriendsSchema } from '../../deploy/cloudflare/src/friends.ts';
import { memoryReportStore, type ReportStore } from '../../packages/protocol/src/report.ts';
import { memoryAccountStore, type AccountStore, type Credential } from '../../packages/protocol/src/signin.ts';
import { memoryAdminStore, type AdminStore } from '../../packages/protocol/src/admin.ts';
import type { LogEntry } from '../../packages/protocol/src/adminTypes.ts';
import { PLAIN, type PlayerRow } from '../../packages/protocol/src/accounts.ts';
import { d1 } from './d1Sqlite.ts';

const NOW = 1_800_000_000;
const DAY = 24 * 3600;

async function sqlite(before = '') {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    if (before) db.exec(before);
    await makeSchema(d1(db));
    return db;
}

const player = (id: string, name: string): PlayerRow => ({ id, pid: `p_${id}`, kind: 'guest', name, nameKey: name.toLowerCase(), look: '', ...PLAIN });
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
    // an account from the start: all of it or nothing
    await say(s.newAccount({ ...player('n', 'Anna'), kind: 'account' }, cred('email:n', 'n'), 'hn', NOW, 'email'));
    await say(s.newAccount({ ...player('n', 'Nils'), kind: 'account' }, cred('email:a', 'n'), 'hn', NOW, 'email'));
    for (const x of [s.player('n'), s.credential('email:n'), s.session('hn')]) await say(x);
    await say(s.newAccount({ ...player('n', 'Nils'), kind: 'account', look: 'k21010110000' }, cred('email:n', 'n'), 'hn', NOW, 'email'));
    for (const x of [s.session('hn'), s.credentialsOf('n'), s.sessionsOf('n'), s.accountHasName('nils', '')]) await say(x);
    await say(s.accountHasName('anna', 'a'));
    await say(s.addCredential(cred('passkey:x', 'a', { type: 'passkey', label: 'Mac', publicKey: 'pk', transports: ['internal', 'hybrid'] })));
    await say(s.addCredential(cred('passkey:x', 'b')));
    await s.useCredential('passkey:x', 7, NOW + 5);
    await say(s.credentialsOf('a'));
    await say(s.credential('passkey:x'));
    await s.addSession('a', 'ha2', NOW + 10, 'passkey');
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
    await say(s.flowState('f'));
    await say(s.endFlow('f'));
    await say(s.endFlow('f'));
    await say(s.flowState('f'));
    await say(s.flowState('nope'));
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
    const want = await story(memoryAccountStore()), got = await story(d1AccountStore(d1(await sqlite())));
    for (let i = 0; i < want.length; i++) assert.deepEqual(plain(got[i]), plain(want[i]), `step ${i}`);
    assert.equal(got.length, want.length);
});

test('what the privacy page promises goes away, goes away', async () => {
    const db = await sqlite(), s = d1AccountStore(d1(db));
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

async function adminStory(s: AccountStore & AdminStore): Promise<unknown[]> {
    const out: unknown[] = [];
    const say = async (x: Promise<unknown>) => { out.push(await x); };
    const log = (act: LogEntry['act'], name: string): LogEntry => ({ at: NOW, byPid: 'p_m', byName: 'Mo', act, pid: 'p_x', name, detail: `${act} it` });
    let n = 0;
    for (const [id, name] of [['a', 'anna'], ['b', 'bo'], ['m', 'mo'], ['h', 'hanna']] as const) await s.create(player(id, name), `h${id}`, NOW + n++);
    await s.makeAccount('m', 'mo', 'mo', cred('email:m', 'm'));
    await s.addSession('m', 'hm2', NOW, 'passkey');
    await say(s.session('hm2'));
    await s.ban('a', NOW + 100, 'p_m', 'Elak', log('ban', 'anna'));
    await s.ban('b', NOW + 50, 'p_m', 'Stygg', log('ban', 'bo'));
    await s.giveRole('m', 'moderator', log('role', 'mo'));
    for (const find of [{ text: 'ANN' }, { text: 'p_b' }, { text: '%' }, { text: 'nobody' }, { pids: ['p_a', 'p_m', 'p_z'] }, { pids: [] }, { staff: true }, { bannedAt: NOW }, { bannedAt: NOW + 50 }] as const) await say(s.find(find as Parameters<AdminStore['find']>[0]));
    await s.ban('a', null, '', '', log('unban', 'anna'));
    await say(s.find({ bannedAt: NOW }));
    // a name an account has: neither the name nor the log entry
    await s.makeAccount('h', 'hanna', 'hanna', cred('email:h', 'h'));
    await say(s.renameBy('h', 'Mo', 'mo', 'hanna', log('rename', 'hanna')));
    await say(s.renameBy('h', 'Namnlös 1', 'namnlosl', 'hanna', log('rename', 'hanna')));
    await say(s.player('h'));
    await s.addLog(log('note', 'Bo'));
    await say(s.logs(3));
    await say(s.logs(50));
    await s.bar('x', NOW + 10);
    await s.bar('x', NOW + 5);
    await say(s.isBarred('x', NOW + 9));
    await say(s.isBarred('x', NOW + 10));
    await say(s.isBarred('y', NOW));
    return out;
}

test('D1 and memory tell the same story of the admin page', async () => {
    const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
    const db = d1(await sqlite());
    const want = await adminStory(memoryAdminStore()), got = await adminStory({ ...d1AccountStore(db), ...d1AdminStore(db) });
    for (let i = 0; i < want.length; i++) assert.deepEqual(plain(got[i]), plain(want[i]), `step ${i}`);
    assert.equal(got.length, want.length);
});

test('a database from before the admin page gets its columns, once, and keeps what it has', async () => {
    const before = `CREATE TABLE players (id TEXT PRIMARY KEY, pid TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK (kind IN ('guest','account')), name TEXT NOT NULL, name_key TEXT NOT NULL, name_changed INTEGER NOT NULL, look TEXT NOT NULL DEFAULT '', voice_ok INTEGER NOT NULL DEFAULT 0, banned_until INTEGER, created INTEGER NOT NULL, last_seen INTEGER NOT NULL);
        CREATE TABLE sessions (id_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE, created INTEGER NOT NULL, last_seen INTEGER NOT NULL);
        INSERT INTO players (id, pid, kind, name, name_key, name_changed, created, last_seen) VALUES ('a', 'p_a', 'guest', 'Anna', 'anna', 1, 1, 1);
        INSERT INTO sessions VALUES ('ha', 'a', 1, 1);`;
    const db = await sqlite(before);
    await makeSchema(d1(db));
    const s = await d1AccountStore(d1(db)).session('ha');
    assert.deepEqual(s, { player: { ...player('a', 'Anna') }, since: 1, via: '' });
});

test('what staff did is forgotten after a year, and a bar when it is over', async () => {
    const db = await sqlite(), s = { ...d1AccountStore(d1(db)), ...d1AdminStore(d1(db)) };
    for (const at of [NOW - 366 * DAY, NOW - 364 * DAY]) await s.addLog({ at, byPid: 'p_m', byName: 'Mo', act: 'note', pid: '', name: 'Bo', detail: '' });
    await s.bar('over', NOW);
    await s.bar('not yet', NOW + 1);
    await forgetOld(d1(db), NOW);
    assert.equal((await s.logs(9)).length, 1);
    assert.deepEqual(db.prepare('SELECT what FROM barred').all().map((r) => r.what), ['not yet']);
});

test('the newest load tests are kept, each once', async () => {
    const db = await sqlite();
    for (const [id, at] of [['b', 2], ['a', 1], ['c', 3], ['c', 3], ['d', 4]] as const) await keepRun(d1(db), id, at, `report ${id}`, 3);
    assert.deepEqual(db.prepare('SELECT id, text FROM load_runs ORDER BY started').all().map((r) => `${r.id} ${r.text}`), ['b report b', 'c report c', 'd report d']);
});

test('new guests are counted per address and day, and the old days forgotten', async () => {
    const db = d1(await sqlite());
    const day = Math.floor(NOW / DAY);
    assert.equal(await newGuestToday(db, 'addr', day), 1);
    assert.equal(await newGuestToday(db, 'addr', day), 2);
    assert.equal(await newGuestToday(db, 'other', day), 1);
    assert.equal(await newGuestToday(db, 'addr', day + 1), 1);
    await forgetOld(db, NOW + 2 * DAY);
    assert.equal(await newGuestToday(db, 'addr', day), 1, 'that day was forgotten');
});

test('reports in D1 answer as the memory store does; a year on the cron forgets them', async () => {
    const db = await sqlite(), D = d1(db);
    const accounts = d1AccountStore(D);
    for (const [id, name] of [['ann0000000', 'Ann'], ['bo00000000', 'Bo']] as const) await accounts.create(player(id, name), `h${id}`, NOW);
    const people = () => [{ pid: 'p_ann0000000', name: 'Ann' }, { pid: 'p_bo00000000', name: 'Bo' }];
    const stores: ReportStore[] = [memoryReportStore(people), d1ReportStore(D)];
    for (const s of stores) {
        await s.add({ reporter: 'p_ann0000000', target: 'p_bo00000000', reason: 'name', note: 'Fult namn', nearby: ['p_bo00000000'], at: NOW - 366 * DAY });
        await s.add({ reporter: 'p_ann0000000', target: 'p_bo00000000', reason: 'harassment', note: '', nearby: [], at: NOW - 10 });
    }
    const [m, d] = await Promise.all(stores.map(async (s) => [await s.known('p_bo00000000'), await s.known('p_cy00000000'), await s.countSince('p_ann0000000', NOW - 3600), await s.list(10)]));
    assert.deepEqual(d, m);
    assert.equal((m![3] as unknown[]).length, 2);
    await forgetOld(D, NOW);
    assert.deepEqual((await stores[1]!.list(10)).map((r) => r.reason), ['harassment']);
});

test('deleting an account deletes its blocks and mutes at once; its reports stay without it', async () => {
    const db = await sqlite(), D = d1(db);
    const accounts = d1AccountStore(D);
    for (const [id, name] of [['ann0000000', 'Ann'], ['bo00000000', 'Bo']] as const) await accounts.create(player(id, name), `h${id}`, NOW);
    await makeFriendsSchema(D);
    const friends = d1FriendStore(D);
    await friends.block('p_ann0000000', 'p_bo00000000', NOW);
    await friends.mute('p_bo00000000', 'p_ann0000000', NOW);
    await d1ReportStore(D).add({ reporter: 'p_ann0000000', target: 'p_bo00000000', reason: 'other', note: 'x', nearby: [], at: NOW });
    await d1ReportStore(D).add({ reporter: 'p_bo00000000', target: 'p_ann0000000', reason: 'other', note: 'y', nearby: [], at: NOW });
    await accounts.removePlayer('ann0000000');
    assert.deepEqual(db.prepare('SELECT who, whom, mute FROM blocks').all().map((r) => `${r.who} ${r.whom} ${r.mute}`), ['p_bo00000000 p_ann0000000 1']);
    const reports = await d1ReportStore(D).list(10);
    // what Ann reported stays, without her; what Bo reported about her stays, her name gone with her
    assert.deepEqual(reports.map((r) => [r.reporter, r.target, r.targetName]), [['p_bo00000000', 'p_ann0000000', ''], [null, 'p_bo00000000', 'Bo']]);
});

test('a database whose blocks came with friends gets the mute column', async () => {
    const db = await sqlite(`CREATE TABLE blocks (who TEXT NOT NULL, whom TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, whom));
        INSERT INTO blocks VALUES ('p_a', 'p_b', 1);`);
    assert.deepEqual(db.prepare('SELECT who, mute FROM blocks').all().map((r) => `${r.who} ${r.mute}`), ['p_a 0']);
});
