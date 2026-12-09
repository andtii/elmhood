import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cookieValue, handleJoin, memoryPlayerStore, SESSION_COOKIE, type JoinReply } from './accounts.ts';
import { verifyJoinToken, type JoinClaims } from './jointoken.ts';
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
    assert.deepEqual(c, { v: 1, pid: j.pid, kind: 'guest', name: 'Åsa', exp: NOW / 1000 + 300 });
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
    store.rows.players.push({ id: 'acc', pid: 'p_account01', kind: 'account', name: 'Åsa', nameKey: 'asa', bannedUntil: null, created: 0, lastSeen: 0 });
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
