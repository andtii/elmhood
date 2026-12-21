import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryPlayerStore, PLAIN, SESSION_COOKIE, type PlayerRow } from './accounts.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { ASK_AGAIN_S, ASKS_AN_HOUR, FRIENDS_PATH, handleFriends, memoryFriendStore, type FriendRequest, type FriendsReply } from './friends.ts';
import { BLOCKS_MOST } from './limits.ts';

const KEY = 'test-key';
const T0 = 1_800_000_000_000;

async function town(...who: [string, PlayerKind][]) {
    const players = memoryPlayerStore();
    for (const [name, kind] of who) {
        const p: PlayerRow = { id: `id-${name}`, pid: `p_${name}`, kind, name, nameKey: name.toLowerCase(), look: '', ...PLAIN };
        await players.create(p, await sha256Hex(`secret-${name}`), T0 / 1000);
    }
    const store = memoryFriendStore(() => players.rows.players);
    let now = T0;
    const call = async (as: string, r?: FriendRequest) => {
        const req = new Request(`https://elmhood.com${FRIENDS_PATH}`, r
            ? { method: 'POST', headers: { cookie: `${SESSION_COOKIE}=secret-${as}`, 'content-type': 'application/json', origin: 'https://elmhood.com' }, body: JSON.stringify(r) }
            : { headers: { cookie: `${SESSION_COOKIE}=secret-${as}` } });
        const res = await handleFriends(req, players, store, { key: KEY }, now);
        return { status: res.status, body: (await res.json()) as FriendsReply & { error?: string; code?: string } };
    };
    return { call, store, later: (s: number) => { now += s * 1000; } };
}

test('friends: asked, answered yes, then both see each other and get a pass', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account']);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).status, 200);
    const bo = await t.call('bo');
    assert.deepEqual(bo.body.incoming.map((q) => q.name), ['ann']);
    assert.deepEqual((await t.call('ann')).body.outgoing.map((q) => q.name), ['bo']);
    const yes = await t.call('bo', { act: 'answer', pid: 'p_ann', yes: true });
    assert.deepEqual(yes.body.friends.map((f) => f.pid), ['p_ann']);
    assert.deepEqual(yes.body.incoming, []);
    assert.deepEqual((await t.call('ann')).body.friends.map((f) => f.name), ['bo']);
    // the pass names the friends, signed
    const [body] = yes.body.pass.split('.');
    assert.deepEqual(JSON.parse(Buffer.from(body!, 'base64url').toString()).friends, ['p_ann']);
    // either can end it
    assert.deepEqual((await t.call('ann', { act: 'remove', pid: 'p_bo' })).body.friends, []);
    assert.deepEqual((await t.call('bo')).body.friends, []);
});

test('friends: only accounts, never oneself, and nothing private in the reply', async () => {
    const t = await town(['ann', 'account'], ['gus', 'guest']);
    const guest = await t.call('gus');
    assert.equal(guest.status, 403);
    assert.equal(guest.body.code, 'guest');
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_gus' })).status, 409);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_ann' })).status, 409);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_nobody' })).status, 409);
    const none = await handleFriends(new Request(`https://elmhood.com${FRIENDS_PATH}`), memoryPlayerStore(), t.store, { key: KEY }, T0);
    assert.equal(none.status, 401);
    // a request from another site is refused
    const forged = await handleFriends(new Request(`https://elmhood.com${FRIENDS_PATH}`, { method: 'POST', headers: { cookie: `${SESSION_COOKIE}=secret-ann`, 'content-type': 'application/json', origin: 'https://evil.example' }, body: '{"act":"ask","pid":"p_gus"}' }), memoryPlayerStore(), t.store, { key: KEY }, T0);
    assert.equal(forged.status, 403);
});

test('friends: asking back is a yes', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account']);
    await t.call('ann', { act: 'ask', pid: 'p_bo' });
    const r = await t.call('bo', { act: 'ask', pid: 'p_ann' });
    assert.deepEqual(r.body.friends.map((f) => f.name), ['ann']);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).body.error, 'Ni är redan vänner.');
});

test('friends: a no keeps the same request away for a day; asking is limited', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account'], ...Array.from({ length: ASKS_AN_HOUR + 1 }, (_, i): [string, PlayerKind] => [`x${i}`, 'account']));
    await t.call('ann', { act: 'ask', pid: 'p_bo' });
    await t.call('bo', { act: 'answer', pid: 'p_ann', yes: false });
    assert.deepEqual((await t.call('bo')).body.incoming, []);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).status, 409);
    t.later(ASK_AGAIN_S + 1);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).status, 200);
    // a second ask while one waits
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).body.error, 'Du har redan frågat.');
    // at most ASKS_AN_HOUR in an hour
    t.later(3601);
    let refused = 0;
    for (let i = 0; i <= ASKS_AN_HOUR; i++) if ((await t.call('ann', { act: 'ask', pid: `p_x${i}` })).status !== 200) refused++;
    assert.equal(refused, 1);
});

test('friends: a block ends the friendship and stops requests both ways', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account']);
    await t.call('ann', { act: 'ask', pid: 'p_bo' });
    await t.call('bo', { act: 'answer', pid: 'p_ann', yes: true });
    const b = await t.call('bo', { act: 'block', pid: 'p_ann' });
    assert.deepEqual(b.body.friends, []);
    assert.deepEqual(b.body.blocked.map((p) => p.name), ['ann']);
    assert.deepEqual((await t.call('ann')).body.friends, []);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).status, 409);
    assert.equal((await t.call('bo', { act: 'ask', pid: 'p_ann' })).body.error, 'Du har blockerat hen.');
    // an answer to a request that came before the block isn't a yes
    await t.call('bo', { act: 'unblock', pid: 'p_ann' });
    assert.deepEqual((await t.call('bo')).body.blocked, []);
    assert.equal((await t.call('ann', { act: 'ask', pid: 'p_bo' })).status, 200);
});

test('friends: a mute only mutes; a block takes its place, and guests can be blocked and muted too', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account'], ['cy', 'guest']);
    await t.call('ann', { act: 'ask', pid: 'p_bo' });
    await t.call('bo', { act: 'answer', pid: 'p_ann', yes: true });
    const m = await t.call('ann', { act: 'mute', pid: 'p_bo' });
    assert.deepEqual(m.body.muted.map((p) => p.name), ['bo']);
    assert.deepEqual(m.body.blocked, []);
    assert.deepEqual(m.body.friends.map((p) => p.name), ['bo']);   // still friends
    assert.equal(await t.store.blocks('p_ann', 'p_bo'), false);     // a mute is no block (groups, requests)
    // blocking a muted player: blocked, no longer listed as muted
    const b = await t.call('ann', { act: 'block', pid: 'p_bo' });
    assert.deepEqual(b.body.blocked.map((p) => p.name), ['bo']);
    assert.deepEqual(b.body.muted, []);
    // muting a blocked one changes nothing; unmuting doesn't unblock
    await t.call('ann', { act: 'mute', pid: 'p_bo' });
    const u = await t.call('ann', { act: 'unmute', pid: 'p_bo' });
    assert.deepEqual(u.body.blocked.map((p) => p.name), ['bo']);
    assert.deepEqual((await t.call('ann', { act: 'unblock', pid: 'p_bo' })).body.blocked, []);
    // a guest
    assert.deepEqual((await t.call('ann', { act: 'block', pid: 'p_cy' })).body.blocked.map((p) => p.name), ['cy']);
    assert.deepEqual((await t.call('ann', { act: 'mute', pid: 'p_nobody' })).status, 409);
    // a guest blocks nobody here: accounts only
    assert.equal((await t.call('cy', { act: 'block', pid: 'p_ann' })).body.code, 'guest');
});

test('friends: at most BLOCKS_MOST blocked and muted', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account']);
    for (let i = 0; i < BLOCKS_MOST; i++) t.store.rows.blocks.push({ who: 'p_ann', whom: `p_x${i}`, at: 0, mute: i % 2 === 0 });
    assert.equal((await t.call('ann', { act: 'block', pid: 'p_bo' })).status, 409);
    assert.equal((await t.call('ann', { act: 'mute', pid: 'p_bo' })).status, 409);
    await t.call('ann', { act: 'unmute', pid: 'p_x0' });
    assert.equal((await t.call('ann', { act: 'block', pid: 'p_bo' })).status, 200);
});

test('friends: bad requests are refused', async () => {
    const t = await town(['ann', 'account']);
    for (const body of [{ act: 'hug', pid: 'p_bo' }, { act: 'ask' }, { act: 'ask', pid: 'x'.repeat(60) }]) {
        assert.equal((await t.call('ann', body as FriendRequest)).status, 400);
    }
});
