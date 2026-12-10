import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleTurn, relayFrom, STUN_SERVERS, TURN_TTL, type TurnConfig, type TurnReply } from './turn.ts';

// as Cloudflare answers (made-up credentials)
const ANSWER = { iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
    { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turn:turn.cloudflare.com:3478?transport=tcp',
        'turn:turn.cloudflare.com:80?transport=tcp', 'turns:turn.cloudflare.com:5349?transport=tcp', 'turns:turn.cloudflare.com:443?transport=tcp'],
    username: 'user', credential: 'pass' },
] };
const RELAY = { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'user', credential: 'pass' };

const get = (method = 'GET') => new Request('https://elmhood.com/api/turn', { method });
/** runs the handler; `api` stands in for Cloudflare's */
async function ask(cfg: TurnConfig, api: () => Response | Promise<Response> = () => Response.json(ANSWER, { status: 201 }), method = 'GET') {
    const calls: { url: string; init: RequestInit }[] = [];
    const error = console.error, errors: string[] = [];
    console.error = (m: string) => { errors.push(m); };
    try {
        const r = await handleTurn(get(method), { ...cfg, fetch: (async (url: string, init: RequestInit) => { calls.push({ url, init }); return api(); }) as typeof fetch });
        const text = await r.text();
        return { status: r.status, headers: r.headers, text, body: JSON.parse(text) as TurnReply, calls, errors };
    } finally { console.error = error; }
}
const KEY = { keyId: 'key-id', token: 'secret-token' };

test('with the key: STUN first, then the relay, with credentials for a day', async () => {
    const r = await ask(KEY);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { iceServers: [...STUN_SERVERS, RELAY], relay: true, ttl: TURN_TTL });
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.calls.length, 1);
    assert.equal(r.calls[0].url, 'https://rtc.live.cloudflare.com/v1/turn/keys/key-id/credentials/generate-ice-servers');
    assert.equal((r.calls[0].init.headers as Record<string, string>).authorization, 'Bearer secret-token');
    assert.equal(r.calls[0].init.body, `{"ttl":${TURN_TTL}}`);
    assert.ok(!r.text.includes('secret-token'));
});

test('without both secrets: STUN only, and Cloudflare is not asked', async () => {
    for (const cfg of [{}, { keyId: 'x' }, { token: 'x' }, { keyId: ' ', token: '' }]) {
        const r = await ask(cfg);
        assert.equal(r.status, 200);
        assert.deepEqual(r.body.iceServers, STUN_SERVERS);
        assert.equal(r.body.relay, false);
        assert.equal(r.calls.length, 0);
    }
});

test('the API failing: STUN only, asked again soon, and the token in no log line', async () => {
    const bad: (() => Response | Promise<Response>)[] = [
        () => new Response('no', { status: 401 }), () => new Response('no', { status: 500 }), () => new Response('not json'),
        () => Response.json({}), () => Response.json(null), () => Response.json({ iceServers: [{ urls: 'turn:x' }] }), () => { throw new Error('unreachable'); },
    ];
    for (const api of bad) {
        const r = await ask(KEY, api);
        assert.equal(r.status, 200);
        assert.deepEqual(r.body, { iceServers: STUN_SERVERS, relay: false, ttl: 60 });
        assert.equal(r.errors.length, 1);
        assert.ok(!r.errors[0].includes('secret-token'));
    }
});

test('asking too often is refused before Cloudflare is asked', async () => {
    const r = await ask({ ...KEY, allow: async () => false });
    assert.equal(r.status, 429);
    assert.equal(r.calls.length, 0);
    assert.equal((await ask({ ...KEY, allow: async () => true })).body.relay, true);
});

test('the relay is for players: somebody without a session gets STUN only', async () => {
    const r = await ask({ ...KEY, isPlayer: async () => false });
    assert.equal(r.body.relay, false);
    assert.equal(r.calls.length, 0);
    assert.equal((await ask({ ...KEY, isPlayer: async () => true })).body.relay, true);
    assert.equal((await ask({ ...KEY, isPlayer: async () => { throw new Error('database'); } })).body.relay, false);
});

test('only GET', async () => {
    const r = await ask(KEY, undefined, 'POST');
    assert.equal(r.status, 405);
    assert.equal(r.calls.length, 0);
});

test('relayFrom: one object instead of a list, and URLs we don\'t know', () => {
    assert.deepEqual(relayFrom({ iceServers: ANSWER.iceServers[1] }), RELAY);
    const other = { urls: ['turn:relay.example:9999'], username: 'u', credential: 'c' };
    assert.deepEqual(relayFrom({ iceServers: [other] }), other);
    assert.equal(relayFrom({ iceServers: [{ ...other, urls: ['stun:x'] }] }), null);
});
