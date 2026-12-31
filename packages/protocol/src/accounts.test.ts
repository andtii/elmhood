import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cookieValue, GUEST_DAY_CAP, guestLook, handleJoin, handleProfile, memoryPlayerStore, PLAIN, SESSION_COOKIE, type JoinReply } from './accounts.ts';
import { verifyJoinToken, type JoinClaims } from './jointoken.ts';
import { DEFAULT_LOOK, decodeLook, encodeLook } from './look.ts';
import { parseBlocklist } from './names.ts';

const KEY = 'test-key-0123456789abcdef0123456789';
const NOW = 1_800_000_000_000;

const join = (body: unknown, opts: { cookie?: string; origin?: string | null; type?: string; method?: string; url?: string } = {}) => {
    const headers: Record<string, string> = { 'content-type': opts.type ?? 'application/json' };
    if (opts.origin !== null) headers.origin = opts.origin ?? 'https://elmhood.com';
    if (opts.cookie) headers.cookie = opts.cookie;
    return new Request(opts.url ?? 'https://elmhood.com/api/join', { method: opts.method ?? 'POST', headers, body: opts.method === 'GET' ? undefined : JSON.stringify(body) });
};
const cookieOf = (r: Response) => {
    const c = r.headers.get('set-cookie') ?? '';
    return `${SESSION_COOKIE}=${cookieValue(c.split(';')[0]!, SESSION_COOKIE)}`;
};

test('a first visit makes a guest, a signed token and a session cookie', async () => {
    const store = memoryPlayerStore();
    const r = await handleJoin(join({ name: '  Åsa ' }), store, { key: KEY }, '1.2.3.4', NOW);
    assert.equal(r.status, 201);
    const set = r.headers.get('set-cookie')!;
    assert.match(set, /^eh_s=[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=31536000$/);
    const j = (await r.json()) as JoinReply;
    assert.equal(j.name, 'Åsa');
    assert.equal(j.kind, 'guest');
    assert.match(j.pid, /^p_[A-Za-z0-9]{10}$/);
    const c = (await verifyJoinToken(j.token, [KEY], NOW / 1000)) as JoinClaims;
    assert.deepEqual(c, { v: 1, pid: j.pid, kind: 'guest', name: 'Åsa', look: encodeLook(DEFAULT_LOOK), exp: NOW / 1000 + 300 });
    // the store keeps only the cookie's hash
    const secret = cookieValue(set.split(';')[0]!, SESSION_COOKIE)!;
    assert.ok(!JSON.stringify(store.rows).includes(secret));
    assert.equal(store.rows.players[0]!.lastSeen, NOW / 1000);
});

test('the cookie brings the same player back; a new name renames them', async () => {
    const store = memoryPlayerStore();
    const r1 = await handleJoin(join({ name: 'Bo' }), store, { key: KEY }, 'ip', NOW);
    const j1 = (await r1.json()) as JoinReply;
    const cookie = cookieOf(r1);
    const r2 = await handleJoin(join({}, { cookie }), store, { key: KEY }, 'ip', NOW + 1000);
    assert.equal(r2.status, 200);
    const j2 = (await r2.json()) as JoinReply;
    assert.equal(j2.pid, j1.pid);
    assert.equal(j2.name, 'Bo');
    const r3 = await handleJoin(join({ name: 'Bosse' }, { cookie }), store, { key: KEY }, 'ip', NOW + 2000);
    const j3 = (await r3.json()) as JoinReply;
    assert.equal(j3.pid, j1.pid);
    assert.equal(j3.name, 'Bosse');
    assert.equal(store.rows.players.length, 1);
    assert.equal(store.rows.players[0]!.lastSeen, Math.floor((NOW + 2000) / 1000));
    // an unknown cookie (deleted guest) starts a new guest
    const r4 = await handleJoin(join({ name: 'Bo' }, { cookie: 'eh_s=nonsense' }), store, { key: KEY }, 'ip', NOW);
    assert.equal(r4.status, 201);
    assert.notEqual(((await r4.json()) as JoinReply).pid, j1.pid);
});

test('refusals: bad names, reserved, blocklist, account names, no name, bans', async () => {
    const store = memoryPlayerStore();
    const cfg = { key: KEY, blocklist: parseBlocklist('badword') };
    for (const name of ['A', 'Admin', 'xbadwordx', '🌲🌲🌲', 12]) {
        const r = await handleJoin(join({ name }), store, cfg, 'ip', NOW);
        assert.equal(r.status, 400, String(name));
        assert.ok(((await r.json()) as { error: string }).error);
    }
    assert.equal((await handleJoin(join({}), store, cfg, 'ip', NOW)).status, 400);
    // an account's name is not for guests
    store.rows.players.push({ id: 'acc', pid: 'p_account01', kind: 'account', name: 'Åsa', nameKey: 'asa', look: '', ...PLAIN, created: 0, lastSeen: 0 });
    assert.equal((await handleJoin(join({ name: 'ASA' }), store, cfg, 'ip', NOW)).status, 409);
    const r = await handleJoin(join({ name: 'Bo' }), store, cfg, 'ip', NOW);
    const cookie = cookieOf(r);
    assert.equal((await handleJoin(join({ name: 'Åsa' }, { cookie }), store, cfg, 'ip', NOW)).status, 409);
    // a banned player gets no token
    store.rows.players.find((p) => p.name === 'Bo')!.bannedUntil = NOW / 1000 + 60;
    assert.equal((await handleJoin(join({}, { cookie }), store, cfg, 'ip', NOW)).status, 403);
});

test('only JSON POSTs from our own origin (CSRF)', async () => {
    const store = memoryPlayerStore();
    assert.equal((await handleJoin(join({ name: 'Bo' }, { origin: 'https://evil.example' }), store, { key: KEY }, 'ip', NOW)).status, 403);
    assert.equal((await handleJoin(join({ name: 'Bo' }, { origin: null }), store, { key: KEY }, 'ip', NOW)).status, 403);
    assert.equal((await handleJoin(join({ name: 'Bo' }, { type: 'text/plain' }), store, { key: KEY }, 'ip', NOW)).status, 415);
    assert.equal((await handleJoin(join(null, { method: 'GET' }), store, { key: KEY }, 'ip', NOW)).status, 405);
    assert.equal(store.rows.players.length, 0);
    // plain http (dev): no Secure flag, so the browser keeps the cookie
    const r = await handleJoin(join({ name: 'Bo' }, { url: 'http://127.0.0.1:6180/api/join', origin: 'http://127.0.0.1:6180' }), store, { key: KEY }, 'ip', NOW);
    assert.equal(r.status, 201);
    assert.ok(!r.headers.get('set-cookie')!.includes('Secure'));
});

test('rate limits: new guests per address, tokens per session', async () => {
    const store = memoryPlayerStore();
    let guests = 0;
    const cfg = { key: KEY, allowNewGuest: async () => ++guests <= 1, allowJoin: async () => false };
    const r = await handleJoin(join({ name: 'Bo' }), store, cfg, 'ip', NOW);
    assert.equal(r.status, 201);
    assert.equal((await handleJoin(join({ name: 'Bo' }), store, cfg, 'ip', NOW)).status, 429);
    assert.equal((await handleJoin(join({}, { cookie: cookieOf(r) }), store, cfg, 'ip', NOW)).status, 429);
});

const profile = (body: unknown, opts: { cookie?: string; origin?: string | null; method?: string } = {}) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (opts.origin !== null) headers.origin = opts.origin ?? 'https://elmhood.com';
    if (opts.cookie) headers.cookie = opts.cookie;
    return new Request('https://elmhood.com/api/profile', { method: opts.method ?? 'PUT', headers, body: JSON.stringify(body) });
};

test('the first join keeps this device\'s figure; a later one never overwrites the profile\'s', async () => {
    const store = memoryPlayerStore();
    const r1 = await handleJoin(join({ name: 'Bo', look: 'k11450302' }), store, { key: KEY }, 'ip', NOW);
    // an old k1 code is stored as the same figure's k2 code
    const j1 = (await r1.json()) as JoinReply;
    assert.match(j1.look, /^k2[a-z0-9]{10}$/);
    assert.equal(decodeLook(j1.look)!.hat, 'beanie');
    assert.equal(((await verifyJoinToken(j1.token, [KEY], NOW / 1000)) as JoinClaims).look, j1.look);
    // another device with another figure: the profile's stays
    const r2 = await handleJoin(join({ look: 'k12530000' }, { cookie: cookieOf(r1) }), store, { key: KEY }, 'ip', NOW);
    assert.equal(((await r2.json()) as JoinReply).look, j1.look);
    // a profile from before looks were kept takes the device's figure once
    store.rows.players[0]!.look = '';
    const r3 = await handleJoin(join({ look: 'k12530000' }, { cookie: cookieOf(r1) }), store, { key: KEY }, 'ip', NOW);
    assert.equal(decodeLook(((await r3.json()) as JoinReply).look)!.hat, 'cap');
    // junk is no look at all
    const r4 = await handleJoin(join({ name: 'Cy', look: '<script>' }), store, { key: KEY }, 'ip2', NOW);
    assert.equal(((await r4.json()) as JoinReply).look, '');
});

test('where the wardrobe is for members, a guest wears the figure it is given', async () => {
    const store = memoryPlayerStore();
    const cfg = { key: KEY, members: true };
    // a new guest: never this device's figure, but one of its own, the same every time
    const r1 = await handleJoin(join({ name: 'Gus', look: 'k12530000' }), store, cfg, 'ip', NOW);
    const j1 = (await r1.json()) as JoinReply;
    assert.equal(j1.look, guestLook(j1.pid));
    assert.ok(decodeLook(j1.look, true));
    assert.equal(guestLook(j1.pid), guestLook(j1.pid));
    const cookie = cookieOf(r1);
    // the wardrobe is refused, a rename is not
    const look = encodeLook({ ...DEFAULT_LOOK, hat: 'sunhat' });
    const no = await handleProfile(profile({ look }, { cookie }), store, cfg, NOW);
    assert.equal(no.status, 403);
    assert.equal(((await no.json()) as { code?: string }).code, 'guest');
    assert.equal(store.rows.players[0]!.look, j1.look);
    assert.equal((await handleProfile(profile({ name: 'Gustav' }, { cookie }), store, cfg, NOW)).status, 200);
    // sending its own figure back is no change
    assert.equal((await handleProfile(profile({ look: j1.look }, { cookie }), store, cfg, NOW)).status, 200);
    // a guest with no figure yet is given one, not this device's
    store.rows.players[0]!.look = '';
    const j2 = (await (await handleJoin(join({ look: 'k12530000' }, { cookie }), store, cfg, 'ip', NOW)).json()) as JoinReply;
    assert.equal(j2.look, guestLook(j1.pid));
    // a guest who dressed before keeps that figure
    store.rows.players[0]!.look = look;
    const j3 = (await (await handleJoin(join({}, { cookie }), store, cfg, 'ip', NOW)).json()) as JoinReply;
    assert.equal(j3.look, look);
    // an account dresses as it likes
    store.rows.players[0]!.kind = 'account';
    const hat = encodeLook({ ...DEFAULT_LOOK, hat: 'cap' });
    assert.equal((await handleProfile(profile({ look: hat }, { cookie }), store, cfg, NOW)).status, 200);
    assert.equal(store.rows.players[0]!.look, hat);
});

test('PUT /api/profile changes the look and name of the cookie\'s player and signs them', async () => {
    const store = memoryPlayerStore();
    const r1 = await handleJoin(join({ name: 'Bo' }), store, { key: KEY }, 'ip', NOW);
    const j1 = (await r1.json()) as JoinReply;
    const cookie = cookieOf(r1);
    const look = encodeLook({ ...DEFAULT_LOOK, top: 'hoodie', bottom: 'skirt', hat: 'sunhat' });
    const r = await handleProfile(profile({ look, name: 'Bosse' }, { cookie }), store, { key: KEY }, NOW);
    assert.equal(r.status, 200);
    const j = (await r.json()) as JoinReply;
    assert.equal(j.pid, j1.pid);
    const c = (await verifyJoinToken(j.token, [KEY], NOW / 1000)) as JoinClaims;
    assert.equal(c.look, look);
    assert.equal(c.name, 'Bosse');
    assert.equal(store.rows.players[0]!.look, look);
    // the next join brings it back
    const again = (await (await handleJoin(join({}, { cookie }), store, { key: KEY }, 'ip', NOW)).json()) as JoinReply;
    assert.equal(again.look, look);
    assert.equal(again.name, 'Bosse');
});

test('an account is renamed in its profile, never by walking in', async () => {
    const store = memoryPlayerStore();
    const cookie = cookieOf(await handleJoin(join({ name: 'Bo' }), store, { key: KEY }, 'ip', NOW));
    store.rows.players[0]!.kind = 'account';
    // not even a bad name is a reason to keep it out
    for (const name of ['Bosse', 'x', 7]) {
        const r = await handleJoin(join({ name }, { cookie }), store, { key: KEY }, 'ip', NOW);
        assert.equal(r.status, 200);
        assert.equal(((await r.json()) as JoinReply).name, 'Bo');
    }
    assert.equal(store.rows.players[0]!.name, 'Bo');
    const r = await handleProfile(profile({ name: 'Bosse' }, { cookie }), store, { key: KEY }, NOW);
    assert.equal(((await r.json()) as JoinReply).name, 'Bosse');
    assert.equal(((await (await handleJoin(join({}, { cookie }), store, { key: KEY }, 'ip', NOW)).json()) as JoinReply).name, 'Bosse');
});

test('PUT /api/profile refusals: no cookie, bad look or name, other origins, too often', async () => {
    const store = memoryPlayerStore();
    const r1 = await handleJoin(join({ name: 'Bo' }), store, { key: KEY }, 'ip', NOW);
    const cookie = cookieOf(r1);
    const good = encodeLook(DEFAULT_LOOK);
    assert.equal((await handleProfile(profile({ look: good }), store, { key: KEY }, NOW)).status, 401);
    assert.equal((await handleProfile(profile({ look: good }, { cookie: 'eh_s=nonsense' }), store, { key: KEY }, NOW)).status, 401);
    assert.equal((await handleProfile(profile({ look: 'k2zzzzzzzzzz' }, { cookie }), store, { key: KEY }, NOW)).status, 400);
    assert.equal((await handleProfile(profile({ look: 7 }, { cookie }), store, { key: KEY }, NOW)).status, 400);
    assert.equal((await handleProfile(profile({ name: 'Admin' }, { cookie }), store, { key: KEY }, NOW)).status, 400);
    assert.equal((await handleProfile(profile({ look: good }, { cookie, origin: 'https://evil.example' }), store, { key: KEY }, NOW)).status, 403);
    assert.equal((await handleProfile(profile({ look: good }, { cookie, method: 'POST' }), store, { key: KEY }, NOW)).status, 405);
    assert.equal((await handleProfile(profile({ look: good }, { cookie }), store, { key: KEY, allowProfile: async () => false }, NOW)).status, 429);
    assert.equal(store.rows.players[0]!.look, '');
    assert.equal(store.rows.players[0]!.name, 'Bo');
    // a banned player can't dress up either
    store.rows.players[0]!.bannedUntil = NOW / 1000 + 60;
    assert.equal((await handleProfile(profile({ look: good }, { cookie }), store, { key: KEY }, NOW)).status, 403);
});

test('new guests are counted by address, one IPv6 household as one, and capped a day', async () => {
    const store = memoryPlayerStore();
    const keys: string[] = [];
    const counts = new Map<string, number>();
    const cfg = {
        key: KEY,
        allowNewGuest: async (a: string) => { keys.push(a); return true; },
        newGuestToday: async (a: string, day: number) => { const k = `${a}/${day}`; counts.set(k, (counts.get(k) ?? 0) + 1); return counts.get(k)!; },
    };
    await handleJoin(join({ name: 'Ett' }), store, cfg, '2001:db8:1:2:aaaa::1', NOW);
    await handleJoin(join({ name: 'Två' }), store, cfg, '2001:db8:1:2:bbbb::9', NOW);
    assert.equal(keys[0], keys[1], 'one /64');
    assert.ok(!keys[0]!.includes('2001'), 'the address itself is not kept');
    for (let i = 2; i < GUEST_DAY_CAP; i++) assert.equal((await handleJoin(join({ name: `Gäst ${i}` }), store, cfg, '2001:db8:1:2::5', NOW)).status, 201);
    const full = await handleJoin(join({ name: 'En till' }), store, cfg, '2001:db8:1:2::5', NOW);
    assert.equal(full.status, 429);
    assert.equal((await handleJoin(join({ name: 'Annan' }), store, cfg, '2001:db8:9:9::5', NOW)).status, 201, 'another household');
    assert.equal((await handleJoin(join({ name: 'I morgon' }), store, cfg, '2001:db8:1:2::5', NOW + 86_400_000)).status, 201, 'the next day');
});

test('an animal that is given to one player is nobody else\'s', async () => {
    const store = memoryPlayerStore(), cfg = { key: KEY };
    const look = encodeLook({ ...DEFAULT_LOOK, hat: 'cap', pet: 'squirrel' }), bare = encodeLook({ ...DEFAULT_LOOK, hat: 'cap' });
    const first = await handleJoin(join({ name: 'Bo', look }), store, cfg, 'ip', NOW), cookie = cookieOf(first);
    assert.equal(((await first.json()) as JoinReply).look, bare);
    const worn = async () => {
        const j = (await (await handleProfile(profile({ look }, { cookie }), store, cfg, NOW)).json()) as JoinReply;
        return ((await verifyJoinToken(j.token, [KEY], NOW / 1000)) as JoinClaims).look;
    };
    assert.equal(await worn(), bare);
    assert.equal(store.rows.players[0]!.look, bare);
    store.rows.players[0]!.ownPet = 'squirrel';
    assert.equal(await worn(), look);
    assert.equal(store.rows.players[0]!.look, look);
    // taken back: gone at the next join, whatever the profile says
    store.rows.players[0]!.ownPet = '';
    assert.equal(((await (await handleJoin(join({}, { cookie }), store, cfg, 'ip', NOW)).json()) as JoinReply).look, bare);
    // a profile without a look: the reply says so, but what is signed is never empty (the server would take the page's own)
    store.rows.players[0]!.look = '';
    const none = (await (await handleJoin(join({}, { cookie }), store, cfg, 'ip', NOW)).json()) as JoinReply;
    assert.equal(none.look, '');
    assert.equal(((await verifyJoinToken(none.token, [KEY], NOW / 1000)) as JoinClaims).look, encodeLook(DEFAULT_LOOK));
    // the others' animals are everybody's
    const dog = encodeLook({ ...DEFAULT_LOOK, pet: 'dog' });
    assert.equal(((await (await handleProfile(profile({ look: dog }, { cookie }), store, cfg, NOW)).json()) as JoinReply).look, dog);
});
