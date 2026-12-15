import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base64url, fromBase64url, newPid, signJoinToken, signOrder, verifyJoinToken, type JoinClaims } from './jointoken.ts';

/** The shared vector: server/tests/token.test.velt checks this exact token with the same key, so
 *  the Worker's signing and the game server's check can't drift apart. */
export const VECTOR_KEY = 'elmhood-test-key-0123456789abcdef';
export const VECTOR_CLAIMS: JoinClaims = { v: 1, pid: 'p_TestVector', kind: 'guest', name: 'Åsa i Älmhult', look: 'k21403020120', exp: 4102444800 };
export const VECTOR_TOKEN = 'eyJ2IjoxLCJwaWQiOiJwX1Rlc3RWZWN0b3IiLCJraW5kIjoiZ3Vlc3QiLCJuYW1lIjoiw4VzYSBpIMOEbG1odWx0IiwibG9vayI6ImsyMTQwMzAyMDEyMCIsImV4cCI6NDEwMjQ0NDgwMH0.kzmQ5CQhGvOs8sRLUKcrChbhF81YXG2bj4mFKk3YmBc';

/** the same order in server/tests/orders.test.velt */
export const VECTOR_ORDER = 'eyJhY3QiOiJkcm9wIiwicGlkIjoicF9UZXN0VmVjdG9yIiwiaG9sZCI6MzAwLCJ0ZXh0IjoiSGVqIGTDpSIsImV4cCI6MTgwMDAwMDAzMH0.dAvT5L1SfZJ_Pj-SrhO3ZDZiAQRtdCI_GI80lH1wqXQ';

const now = 1_800_000_000;

test('the shared vector signs to the same token the Velt test checks', async () => {
    assert.equal(await signJoinToken(VECTOR_CLAIMS, VECTOR_KEY), VECTOR_TOKEN);
});

test('an order signs to what the Velt test checks, and is no join token', async () => {
    assert.equal(await signOrder({ act: 'drop', pid: 'p_TestVector', hold: 300, text: 'Hej då' }, VECTOR_KEY, now), VECTOR_ORDER);
    assert.equal(await verifyJoinToken(VECTOR_ORDER, [VECTOR_KEY], now), 'bad signature');
});

test('good, expired, forged, wrong key, garbage', async () => {
    const key = 'k-0123456789abcdef0123456789abcdef';
    const good = await signJoinToken({ v: 1, pid: 'p_abcdefghij', kind: 'guest', name: 'Bo', look: '', exp: now + 300 }, key);
    const c = await verifyJoinToken(good, [key], now);
    assert.equal(typeof c, 'object');
    assert.equal((c as JoinClaims).name, 'Bo');
    assert.equal(await verifyJoinToken(await signJoinToken({ v: 1, pid: 'p_abcdefghij', kind: 'guest', name: 'Bo', look: '', exp: now - 1 }, key), [key], now), 'expired');
    const [, sig] = good.split('.');
    const evil = base64url(new TextEncoder().encode(JSON.stringify({ v: 1, pid: 'p_EVILEVILEV', kind: 'guest', name: 'Admin', exp: now + 300 })));
    assert.equal(await verifyJoinToken(`${evil}.${sig}`, [key], now), 'bad signature');
    assert.equal(await verifyJoinToken(good, ['other'], now), 'bad signature');
    // during a key change both keys are good
    assert.equal(typeof (await verifyJoinToken(good, ['other', key], now)), 'object');
    assert.equal(await verifyJoinToken('e30.!!!', [key], now), 'malformed');
    assert.equal(await verifyJoinToken('nodot', [key], now), 'malformed');
});

test('base64url round trip and pids', () => {
    const b = new Uint8Array([0, 255, 62, 63, 1, 2, 3]);
    assert.deepEqual(fromBase64url(base64url(b)), b);
    assert.throws(() => fromBase64url('a+b'));
    const p = newPid();
    assert.match(p, /^p_[A-Za-z0-9]{10}$/);
    assert.notEqual(newPid(), p);
});

test('a load test\'s player is marked, and a real player\'s token is as before', async () => {
    const c: JoinClaims = { v: 1, pid: 't_0000000001', kind: 'guest', name: 'Test 1', look: '', exp: 4102444800 };
    const real = await signJoinToken(c, 'k'), marked = await signJoinToken({ ...c, test: true }, 'k');
    assert.equal(new TextDecoder().decode(fromBase64url(real.split('.')[0]!)).includes('test'), false);
    assert.equal(((await verifyJoinToken(real, ['k'], 1)) as JoinClaims).test, undefined);
    assert.equal(((await verifyJoinToken(marked, ['k'], 1)) as JoinClaims).test, true);
});
