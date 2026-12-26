import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressKey, bannedText, handleJoin, handleProfile, PLAIN, SESSION_COOKIE, type JoinReply, type Role } from './accounts.ts';
import { handleAdmin, memoryAdminStore, STAFF_SECONDS, type Town } from './admin.ts';
import { FOREVER, mayAct, mayChangeBan, MODERATOR_BAN, type AdminDone, type AdminError, type AdminPlayer, type AdminView } from './adminTypes.ts';
import { memoryTagStore } from './graffiti.ts';
import { sha256Hex, type Order } from './jointoken.ts';
import { nameKey } from './names.ts';
import type { Note } from './notes.ts';
import type { ServerView } from './serverKeep.ts';
import { FRESH_SECONDS, handleAccount, type Via } from './signin.ts';

const KEY = 'test-key-0123456789abcdef0123456789';
const NOW = 1_800_000_000;
const ORIGIN = 'https://elmhood.com';
const DAY = 24 * 60;

/** A town with players in it, its game server, and what each of them can do. */
async function town() {
    const store = memoryAdminStore();
    const t = {
        store, now: NOW, orders: [] as Order[], loads: [] as unknown[], asked: [] as number[], online: [] as string[], answers: true,
        notes: [{ id: 'n1', board: 'b', text: 'Dum lapp', author: 'Bo', at: NOW * 1000 }] as unknown as Note[],
        log: () => store.rows.log ?? [],
        row: (name: string) => store.rows.players.find((p) => p.name === name)!,
        pid: (name: string) => t.row(name).pid,
        async player(name: string, kind: 'guest' | 'account', role: Role = '', via: Via = kind === 'guest' ? '' : 'passkey') {
            const id = `id-${name}`, secret = `secret-${name}`;
            await store.create({ id, pid: `p_${name}`, kind, name, nameKey: nameKey(name), look: '', ...PLAIN, role }, 'unused', t.now);
            await store.dropSession('unused');
            await store.addSession(id, await sha256Hex(secret), t.now, via);
            const key = (type: 'email' | 'passkey', label: string) => store.addCredential({ id: `${type}:${label}`, playerId: id, type, label, publicKey: '', counter: 0, transports: [], created: t.now, lastUsed: t.now });
            if (kind === 'account') await key('email', `${name.toLowerCase()}@example.se`);
            if (via === 'passkey') await key('passkey', name);
            return t.as(name);
        },
        as(name: string) {
            const cookie = `${SESSION_COOKIE}=secret-${name}`;
            const headers = { origin: ORIGIN, 'content-type': 'application/json', cookie };
            const admin = (path: string, init: RequestInit) => handleAdmin(new Request(`${ORIGIN}/api/admin${path}`, init), store, game, t.now * 1000);
            return {
                get: (path = '') => admin(path, { headers: { cookie } }),
                post: (path: string, body: object) => admin(path, { method: 'POST', headers, body: JSON.stringify(body) }),
                view: async () => (await (await admin('', { headers: { cookie } })).json()) as AdminView,
                raw: admin,
                join: (name?: string, ip = '1.2.3.4') => handleJoin(new Request(`${ORIGIN}/api/join`, { method: 'POST', headers, body: JSON.stringify({ name }) }), store, { key: KEY, contact: 'privacy@example.se' }, ip, t.now * 1000),
                profile: (body: object) => handleProfile(new Request(`${ORIGIN}/api/profile`, { method: 'PUT', headers, body: JSON.stringify(body) }), store, { key: KEY }, t.now * 1000),
                account: (path: string, body: object = {}) => handleAccount(new Request(`${ORIGIN}/api/account${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), store, { key: KEY, sendCode: async () => {} }, 'ip', t.now * 1000),
            };
        },
        /** somebody new, without a cookie */
        stranger: (name: string, ip: string) => handleJoin(new Request(`${ORIGIN}/api/join`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ name }) }), store, { key: KEY }, ip, t.now * 1000),
    };
    const game: Town = {
        order: async (o) => { t.orders.push(o); return t.answers ? { online: t.online } : null; },
        server: async (since) => { t.asked.push(since); return { state: 'good' } as ServerView; },
        notes: async () => t.notes,
        tags: memoryTagStore(() => store.rows.players, [{ id: 7, pid: 'p_Bo', day: '20270115', at: NOW - 60, slot: 2, parts: [{ s: 0, c: 0, z: 1, t: 1, x: 3, y: 3 }] }]),
        plays: async () => [{ song: 'a-01', player: 1, radio: 0, first: 1, last: 1 }, { song: 'b-02', player: 2, radio: 3, first: 1, last: 2 }],
        load: {
            view: async (run) => (run === 'x' ? null : { run: run ?? null }),
            act: async (what, body) => { t.loads.push([what, body]); return body.bad ? { error: 'Nej.' } : what === 'keep' ? {} : { log: { name: 'Femtio', detail: '50 spelare' } }; },
        },
        removeNote: async (id) => {
            const n = t.notes.find((x) => x.id === id) ?? null;
            t.notes = t.notes.filter((x) => x !== n);
            return n;
        },
    };
    return t;
}
const errorOf = async (r: Response) => (await r.json()) as AdminError;

test('who may act on whom', () => {
    const p = (pid: string, role: Role, owner = false) => ({ pid, role, owner });
    const [boss, boss2, mod, mod2, bo, own] = [p('a', 'admin'), p('b', 'admin'), p('m', 'moderator'), p('n', 'moderator'), p('x', ''), p('o', 'admin', true)] as const;
    assert.deepEqual([mayAct(boss!, bo!), mayAct(boss!, mod!), mayAct(mod!, bo!), mayAct(boss!, boss2!), mayAct(own!, boss!)], [true, true, true, true, true]);
    for (const [me, them] of [[boss, boss], [boss, own], [own, own], [mod, mod], [mod, mod2], [mod, boss], [mod, own], [bo, mod], [bo, p('y', '')]] as const) assert.equal(mayAct(me!, them!), false, `${me!.pid} on ${them!.pid}`);
    const ban = { bannedUntil: 100, bannedBy: 'm' };
    assert.deepEqual([mayChangeBan(mod!, ban, 50), mayChangeBan(mod2!, ban, 50), mayChangeBan(mod2!, ban, 100), mayChangeBan(boss!, ban, 50)], [true, false, true, true]);
});

test('only moderators and admins, signed in with a passkey, not long ago', async () => {
    const t = await town();
    const nobody = t.as('Nobody'), bo = await t.player('Bo', 'account'), guest = await t.player('Gus', 'guest', 'admin');
    assert.equal((await errorOf(await nobody.get())).code, 'sign-in');
    assert.equal((await bo.get()).status, 403);
    assert.equal((await guest.get()).status, 401);
    // an admin by mail or Google: whoever gets into their mailbox is none
    for (const via of ['email', 'google', ''] as const) {
        const r = await (await t.player(`By${via}`, 'account', 'admin', via)).get();
        assert.deepEqual([r.status, (await errorOf(r)).code], [401, 'sign-in'], via);
    }
    const mod = await t.player('Mo', 'account', 'moderator');
    assert.equal((await mod.get()).status, 200);
    // a guest's and a plain account's every request is refused, whatever it is
    for (const path of ['/ban', '/unban', '/rename', '/role', '/note']) for (const who of [nobody, bo, guest]) assert.ok((await who.post(path, { pid: t.pid('Mo'), id: 'n1', minutes: 5, why: 'därför' })).status >= 401, path);
    assert.deepEqual([t.orders.filter((o) => o.act !== 'who'), t.log(), t.notes.length], [[], [], 1]);
    // a banned moderator is none for as long
    t.row('Mo').bannedUntil = NOW + 60;
    assert.equal((await mod.get()).status, 403);
    t.row('Mo').bannedUntil = null;
    t.now = NOW + STAFF_SECONDS;
    assert.equal((await errorOf(await mod.get())).code, 'sign-in');
});

test('staff see how many times each song has been played, the most played first', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator');
    const r = await mod.get('/plays');
    assert.equal(r.status, 200);
    assert.deepEqual(((await r.json()) as { plays: { song: string }[] }).plays.map((p) => p.song), ['b-02', 'a-01']);
    assert.equal((await (await t.player('Bo', 'account')).get('/plays')).status, 403);
});

test('only our own page, only JSON, only what there is', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator');
    const cookie = `${SESSION_COOKIE}=secret-Mo`, type = { 'content-type': 'application/json' };
    assert.equal((await mod.raw('/note', { method: 'POST', headers: { ...type, cookie }, body: '{"id":"n1"}' })).status, 403);
    assert.equal((await mod.raw('/note', { method: 'POST', headers: { ...type, cookie, origin: 'https://evil.example' }, body: '{"id":"n1"}' })).status, 403);
    assert.equal((await mod.raw('/note', { method: 'POST', headers: { cookie, origin: ORIGIN, 'content-type': 'text/plain' }, body: '{"id":"n1"}' })).status, 403);
    for (const body of ['', '[]', 'null', '7', '{']) assert.equal((await mod.raw('/note', { method: 'POST', headers: { ...type, cookie, origin: ORIGIN }, body })).status, 400, body);
    for (const path of ['/nope', '/constructor', '/ban']) assert.equal((await mod.get(path)).status, 404, path);
    assert.equal((await mod.raw('/note', { method: 'DELETE', headers: { cookie, origin: ORIGIN } })).status, 404);
    assert.equal(t.notes.length, 1);
});

test('what staff see: no addresses, and the staff and the log for admins only', async () => {
    const t = await town();
    const boss = await t.player('Boss', 'account', 'admin'), mod = await t.player('Mo', 'account', 'moderator');
    await t.player('Bo', 'guest');
    t.online = [t.pid('Bo'), t.pid('Mo')];
    const v = await mod.view();
    assert.deepEqual([v.me.name, v.online!.map((p) => [p.name, p.online]).sort(), v.notes.length, v.staff, v.log], ['Mo', [['Bo', true], ['Mo', true]], 1, undefined, undefined]);
    const all = await boss.view();
    assert.deepEqual([all.staff!.map((p) => p.name).sort(), all.log], [['Boss', 'Mo'], []]);
    assert.ok(!JSON.stringify([v, all]).includes('@'));
    // the game server doesn't answer: not the same as nobody online
    t.answers = false;
    assert.equal((await mod.view()).online, null);

    const search = async (q: string) => ((await (await mod.get(`/players?q=${encodeURIComponent(q)}`)).json()) as { players: AdminPlayer[] }).players.map((p) => p.name);
    assert.deepEqual([(await search('bo')).sort(), await search('BÖS'), await search('p_Mo'), await search('p'), await search('%%'), await search('--')], [['Bo', 'Boss'], ['Boss'], ['Mo'], [], [], []]);
});

test('put out: gone at once, told until when and why, and in again after', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), bo = await t.player('Bo', 'guest');
    assert.equal((await bo.join()).status, 200);
    const r = await mod.post('/ban', { pid: t.pid('Bo'), minutes: 10, why: ` Elak\n i${String.fromCharCode(0x202e)} chatten ` });
    assert.deepEqual(await r.json(), { ok: true, dropped: true } satisfies AdminDone);
    assert.deepEqual(t.orders.at(-1), { act: 'drop', pid: t.pid('Bo'), hold: 300, text: '' });
    assert.deepEqual(t.log().map((l) => [l.byName, l.act, l.name, l.detail]), [['Mo', 'ban', 'Bo', '10 min: Elak i chatten']]);
    const out = await bo.join();
    assert.equal(out.status, 403);
    assert.match(((await out.json()) as { error: string }).error, /^Du är avstängd från spelet till .+\. Orsak: Elak i chatten\. Tycker du att det är fel\? Skriv till privacy@example\.se\.$/);
    assert.equal((await bo.profile({ name: 'Bosse' })).status, 403);
    assert.deepEqual((await mod.view()).banned.map((p) => [p.name, p.bannedUntil, p.bannedWhy]), [['Bo', NOW + 600, 'Elak i chatten']]);
    t.now += 600;
    assert.equal((await bo.join()).status, 200);
    assert.deepEqual((await mod.view()).banned, []);
    // a reason is needed, a time, and a player
    for (const b of [{ why: 'x' }, { why: '' }, {}, { why: 'därför', minutes: 0 }, { why: 'därför', minutes: 1.5 }, { why: 'därför', minutes: '10' }, { why: 'därför', minutes: undefined }]) assert.equal((await mod.post('/ban', { pid: t.pid('Bo'), minutes: 10, ...b })).status, 400, JSON.stringify(b));
    assert.equal((await mod.post('/ban', { pid: 'p_nobody', minutes: 10, why: 'därför' })).status, 404);
    // the game server didn't answer: it says so
    t.answers = false;
    assert.deepEqual(await (await mod.post('/ban', { pid: t.pid('Bo'), minutes: 10, why: 'därför' })).json(), { ok: true, dropped: false });
});

test('a banned player gets in no other way: not as a new guest, not with a new account', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator');
    const bo = await t.player('Bo', 'guest');
    await mod.post('/ban', { pid: t.pid('Bo'), minutes: 7 * DAY, why: 'därför' });
    assert.equal((await t.stranger('Bosse', '1.2.3.4')).status, 201);   // nobody knows where Bo is yet
    await bo.join();
    assert.equal((await t.stranger('Bosse 2', '1.2.3.4')).status, 403);
    assert.equal((await t.stranger('Cia', '9.9.9.9')).status, 201);
    // others there who have been here before aren't in it, and it is over in a day
    const cia = await t.player('Cilla', 'guest');
    assert.equal((await cia.join(undefined, '1.2.3.4')).status, 200);
    t.now += 24 * 3600;
    assert.equal((await t.stranger('Dan', '1.2.3.4')).status, 201);
    // (the address itself isn't kept)
    assert.ok(!JSON.stringify(t.store.rows).includes('1.2.3.4'));

    // an account that is deleted while it is banned: its address makes no new one till it's over
    const t2 = await town(), mod2 = await t2.player('Mo', 'account', 'moderator'), ann = await t2.player('Ann', 'account');
    await mod2.post('/ban', { pid: t2.pid('Ann'), minutes: DAY, why: 'därför' });
    assert.equal((await ann.account('/delete')).status, 200);
    assert.equal(t2.row('Ann'), undefined);
    assert.equal(Object.values(t2.store.rows.barred ?? {}).filter((until) => until === NOW + DAY * 60).length, 2);
    assert.ok(!JSON.stringify(t2.store.rows.barred).includes('ann@'));
});

test('an IPv6 household is one address', async () => {
    const k = (ip: string) => addressKey(KEY, ip);
    assert.equal(await k('2001:db8:1:2:3:4:5:6'), await k('2001:0DB8:1:2::9'));
    assert.equal(await k('2001:db8::1'), await k('2001:db8:0:0:aaaa::'));
    assert.notEqual(await k('2001:db8:1:2::1'), await k('2001:db8:1:3::1'));
    assert.notEqual(await k('1.2.3.4'), await k('1.2.3.5'));
});

test('a moderator bans for a week at most; for good is an admin who has just shown it is them', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), boss = await t.player('Boss', 'account', 'admin');
    await t.player('Bo', 'guest');
    const ban = (who: typeof mod, minutes: number | null) => who.post('/ban', { pid: t.pid('Bo'), minutes, why: 'därför' });
    assert.equal((await ban(mod, MODERATOR_BAN + 1)).status, 403);
    assert.equal((await ban(mod, null)).status, 403);
    assert.equal((await ban(mod, MODERATOR_BAN)).status, 200);
    t.now += FRESH_SECONDS;
    assert.equal((await errorOf(await ban(boss, null))).code, 'reauth');
    assert.equal((await ban(boss, 30 * DAY)).status, 200);
    t.now -= FRESH_SECONDS;
    assert.equal((await ban(boss, null)).status, 200);
    assert.equal(t.row('Bo').bannedUntil, FOREVER);
    assert.match(bannedText(t.row('Bo')), /^Du är avstängd från spelet\. Orsak/);
    // an admin's ban isn't a moderator's to shorten or lift; their own is
    assert.equal((await ban(mod, 10)).status, 403);
    assert.equal((await mod.post('/unban', { pid: t.pid('Bo') })).status, 403);
    assert.equal((await boss.post('/unban', { pid: t.pid('Bo') })).status, 200);
    assert.deepEqual(t.orders.at(-1), { act: 'free', pid: t.pid('Bo') });
    assert.equal((await t.as('Bo').join()).status, 200);
    await ban(mod, 60);
    assert.equal((await mod.post('/unban', { pid: t.pid('Bo') })).status, 200);
});

test('nobody acts on themselves or the owner, and a moderator on no staff', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), boss = await t.player('Boss', 'account', 'admin');
    const own = await t.player('Owen', 'account', 'admin');
    t.row('Owen').owner = true;
    await t.player('Mia', 'account', 'moderator');
    await t.player('Boss2', 'account', 'admin');
    for (const [who, them] of [[mod, 'Mo'], [mod, 'Mia'], [mod, 'Boss'], [mod, 'Owen'], [boss, 'Boss'], [boss, 'Owen'], [own, 'Owen']] as const)
        for (const [path, more] of [['/ban', { minutes: 10, why: 'därför' }], ['/unban', {}], ['/rename', {}], ['/role', { role: '' }], ['/role', { role: 'moderator' }]] as const)
            assert.equal((await who.post(path, { pid: t.pid(them), ...more })).status, 403, `${path} ${them}`);
    assert.deepEqual(t.log(), []);
    assert.deepEqual([t.row('Owen').role, t.row('Owen').bannedUntil, t.row('Owen').name], ['admin', null, 'Owen']);
    assert.equal((await boss.post('/ban', { pid: t.pid('Mia'), minutes: 10, why: 'därför' })).status, 200);
    // the owner can be seen as one, and acts on any other admin
    assert.equal((await boss.view()).staff!.find((p) => p.name === 'Owen')!.owner, true);
    assert.equal((await own.post('/role', { pid: t.pid('Boss2'), role: '' })).status, 200);
});

test('a name taken away: another at once, and never the old one again', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), bo = await t.player('Dumbom', 'guest');
    const pid = t.pid('Dumbom');
    assert.equal((await mod.post('/rename', { pid })).status, 200);
    const name = t.store.rows.players.find((p) => p.pid === pid)!.name;
    assert.match(name, /^Namnlös \d{4}$/);
    const o = t.orders.at(-1)!;
    assert.ok(o.act === 'drop' && o.hold === 0 && o.text.includes(name));
    assert.deepEqual(t.log().map((l) => [l.act, l.name, l.detail]), [['rename', 'Dumbom', name]]);
    assert.equal(((await (await bo.join()).json()) as JoinReply).name, name);
    for (const again of ['Dumbom', 'dum-b0m']) {
        assert.equal((await bo.join(again)).status, 400, again);
        assert.equal((await bo.profile({ name: again })).status, 400, again);
    }
    assert.equal((await bo.join('Bo')).status, 200);
});

test('roles, admin too: an admin who has just shown it is them, to an account with a passkey', async () => {
    const t = await town(), boss = await t.player('Boss', 'account', 'admin'), mod = await t.player('Mo', 'account', 'moderator');
    const bo = await t.player('Bo', 'account');
    await t.player('Mailis', 'account', '', 'email');
    await t.player('Gus', 'guest');
    const give = (who: typeof boss, name: string, role: string) => who.post('/role', { pid: t.pid(name), role });
    assert.equal((await give(mod, 'Bo', 'moderator')).status, 403);
    assert.equal((await give(boss, 'Gus', 'moderator')).status, 400);
    assert.equal((await give(boss, 'Mailis', 'moderator')).status, 400);
    for (const role of ['owner', 'Admin', undefined]) assert.equal((await give(boss, 'Bo', role as string)).status, 403);
    // a moderator makes no admins, nor themselves one
    assert.equal((await give(mod, 'Bo', 'admin')).status, 403);
    assert.equal((await give(mod, 'Mo', 'admin')).status, 403);
    assert.equal((await bo.get()).status, 403);
    assert.equal((await give(boss, 'Bo', 'moderator')).status, 200);
    assert.equal((await bo.get()).status, 200);
    t.now += FRESH_SECONDS;
    assert.equal((await errorOf(await give(boss, 'Bo', ''))).code, 'reauth');
    t.now -= FRESH_SECONDS;
    assert.equal((await give(boss, 'Bo', '')).status, 200);
    assert.equal((await bo.get()).status, 403);
    // an admin makes admins, and takes it back
    assert.equal((await give(boss, 'Mailis', 'admin')).status, 400);
    assert.equal((await give(boss, 'Bo', 'admin')).status, 200);
    assert.equal((await bo.view()).me.role, 'admin');
    t.now += FRESH_SECONDS;
    assert.equal((await errorOf(await give(boss, 'Bo', 'moderator'))).code, 'reauth');
    t.now -= FRESH_SECONDS;
    assert.equal((await give(boss, 'Bo', 'moderator')).status, 200);
    assert.equal((await give(boss, 'Mo', 'admin')).status, 200);
    assert.equal((await give(mod, 'Boss', '')).status, 200);
    assert.deepEqual(t.log().map((l) => [l.act, l.byName, l.name, l.detail]), [
        ['role', 'Boss', 'Bo', 'moderator'], ['role', 'Boss', 'Bo', 'ingen'], ['role', 'Boss', 'Bo', 'admin'], ['role', 'Boss', 'Bo', 'moderator'], ['role', 'Boss', 'Mo', 'admin'], ['role', 'Mo', 'Boss', 'ingen'],
    ]);
});

test('staff\'s ways in are changed only with the passkey', async () => {
    const t = await town();
    // whoever reads an admin's mail: signed in by mail, just now
    const thief = await t.player('Boss', 'account', 'admin', 'email');
    await t.store.addCredential({ id: 'passkey:Boss', playerId: t.row('Boss').id, type: 'passkey', label: 'x', publicKey: '', counter: 0, transports: [], created: NOW, lastUsed: NOW });
    for (const [path, body] of [['/passkey/new', {}], ['/remove', { id: 'passkey:Boss' }], ['/delete', {}]] as const) assert.equal((await errorOf(await thief.account(path, body))).code, 'reauth', path);
    const mod = await t.player('Mo', 'account', 'moderator');
    assert.equal((await mod.account('/passkey/new')).status, 200);
    // the last passkey stays
    assert.equal((await mod.account('/remove', { id: 'passkey:Mo' })).status, 400);
    t.row('Mo').role = '';
    assert.equal((await mod.account('/remove', { id: 'passkey:Mo' })).status, 200);
});

test('a note is taken down', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator');
    assert.equal((await mod.post('/note', { id: 'nope' })).status, 404);
    assert.equal((await mod.post('/note', { id: 'n1' })).status, 200);
    assert.deepEqual([t.notes, t.log().map((l) => [l.act, l.name, l.detail])], [[], [['note', 'Bo', 'Dum lapp']]]);
});

test('how the server is doing: for staff with their passkey, nobody else', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), boss = await t.player('Boss', 'account', 'admin');
    const bo = await t.player('Bo', 'account'), gus = await t.player('Gus', 'guest'), mail = await t.player('Mia', 'account', 'admin', 'email');
    for (const [who, status] of [[bo, 403], [gus, 401], [mail, 401]] as const) assert.equal((await who.get('/server')).status, status);
    assert.equal((await mod.raw('/server', {})).status, 401);
    assert.equal((await mod.post('/server', {})).status, 404);
    assert.deepEqual(t.asked, []);
    for (const who of [mod, boss]) assert.equal((await who.get('/server')).status, 200);
    for (const q of ['?since=1800000000000', '?since=-5', '?since=x']) await mod.get(`/server${q}`);
    assert.deepEqual(t.asked, [0, 0, 1_800_000_000_000, 0, 0]);
    t.now += STAFF_SECONDS;
    assert.equal((await boss.get('/server')).status, 401);
});

test('load tests: admins alone, started only with the passkey just shown, and in the log', async () => {
    const t = await town(), mod = await t.player('Mo', 'account', 'moderator'), boss = await t.player('Boss', 'account', 'admin');
    const bo = await t.player('Bo', 'account'), mail = await t.player('Mia', 'account', 'admin', 'email');
    for (const [who, status] of [[mod, 403], [bo, 403], [mail, 401], [t.as('Nobody'), 401]] as const) {
        assert.equal((await who.get('/load')).status, status);
        for (const what of ['start', 'stop', 'keep', 'forget']) assert.equal((await who.post(`/load/${what}`, {})).status, status);
    }
    assert.deepEqual([t.loads, t.log()], [[], []]);
    assert.equal((await boss.get('/load')).status, 200);
    assert.equal((await boss.get('/load?run=x')).status, 404);
    // from another site, or as a link
    assert.equal((await boss.raw('/load/start', { method: 'POST', headers: { cookie: `${SESSION_COOKIE}=secret-Boss`, 'content-type': 'application/json', origin: 'https://evil.example' }, body: '{}' })).status, 403);
    assert.equal((await boss.get('/load/start')).status, 404);
    assert.equal((await boss.post('/load/start', { setup: 1 })).status, 200);
    assert.equal((await errorOf(await boss.post('/load/start', { bad: true }))).error, 'Nej.');
    t.now += FRESH_SECONDS;
    assert.equal((await errorOf(await boss.post('/load/start', {}))).code, 'reauth');
    // stopping never waits for a sign-in
    assert.equal((await boss.post('/load/stop', {})).status, 200);
    assert.equal((await boss.post('/load/keep', {})).status, 200);
    assert.deepEqual(t.loads.map((x) => (x as string[])[0]), ['start', 'start', 'stop', 'keep']);
    assert.deepEqual(t.log().map((l) => [l.act, l.name, l.detail, l.byName]), [['load', 'Femtio', '50 spelare', 'Boss'], ['load-stop', 'Femtio', '50 spelare', 'Boss']]);
});

test('a moderator wipes a tag off the wall, and it is in the log', async () => {
    const t = await town();
    await t.player('Bo', 'account');
    const mod = await t.player('Mod', 'account', 'moderator'), boss = await t.player('Boss', 'account', 'admin');
    assert.deepEqual((await mod.view()).tags.map((x) => [x.id, x.name]), [[7, 'Bo']]);
    assert.equal((await (await t.player('Ann', 'account')).post('/tag', { id: 7 })).status, 403);
    for (const id of [8, '7', null]) assert.equal((await mod.post('/tag', { id })).status, 404);
    assert.equal((await mod.post('/tag', { id: 7 })).status, 200);
    const v = await boss.view();
    assert.deepEqual([v.tags, v.log![0]!.act, v.log![0]!.name, v.log![0]!.detail], [[], 'tag', 'Bo', 'röd stjärna']);
});
