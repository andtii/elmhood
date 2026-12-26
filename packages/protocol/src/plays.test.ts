import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressLimiter } from './addressLimiter.ts';
import { counted, handlePlays, isSongId, memoryPlayStore, PLAY, ranked } from './plays.ts';

const post = (body: unknown) => new Request('https://elmhood.com/plays', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('a play counts one, in the player or on the radio, and keeps nothing about who', async () => {
    const store = memoryPlayStore(), lim = new AddressLimiter(PLAY);
    assert.equal((await handlePlays(post({ song: 'rallarradion-08', from: 'player' }), store, lim, '1.2.3.4', 1000)).status, 200);
    assert.equal((await handlePlays(post({ song: 'rallarradion-08', from: 'radio' }), store, lim, '5.6.7.8', 2000)).status, 200);
    assert.equal((await handlePlays(post({ song: 'rallarradion-08', from: 'radio', pid: 'p_abcdefghij', name: 'Ann' }), store, lim, '1.2.3.4', 3000)).status, 200);
    assert.deepEqual(store.rows(), [{ song: 'rallarradion-08', player: 1, radio: 2, first: 1000, last: 3000 }]);
    // nothing of the address, a player or a name is in what is kept
    assert.doesNotMatch(JSON.stringify(store.rows()), /1\.2\.3\.4|5\.6\.7\.8|p_|Ann/);
});

test('only a song id and where from; only POST', async () => {
    const store = memoryPlayStore(), lim = new AddressLimiter(PLAY);
    for (const b of ['', '{', 'null', '[]', { song: 'x' }, { song: 'Ä', from: 'player' }, { song: '../x', from: 'radio' }, { song: 'a-1', from: 'tv' }, { song: 'a'.repeat(65), from: 'player' }])
        assert.equal((await handlePlays(post(b), store, lim, 'a')).status, 400, JSON.stringify(b));
    assert.equal((await handlePlays(new Request('https://elmhood.com/plays'), store, lim, 'a')).status, 405);
    assert.equal(store.rows().length, 0);
    assert.ok(isSongId('mockeln-12') && !isSongId('') && !isSongId(7));
});

test('one address counts at most so many a minute and an hour, and forgets after the hour', async () => {
    const store = memoryPlayStore(), lim = new AddressLimiter(PLAY);
    const send = (t: number) => handlePlays(post({ song: 'a-01', from: 'radio' }), store, lim, 'one', t);
    for (let i = 0; i < PLAY.perMinute; i++) assert.equal((await send(i)).status, 200);
    assert.equal((await send(100)).status, 429);
    assert.equal((await handlePlays(post({ song: 'a-01', from: 'radio' }), store, lim, 'other', 100)).status, 200);
    assert.equal((await send(61_000)).status, 200);
    assert.equal((await store.get('a-01'))!.radio, PLAY.perMinute + 2);
});

test('no more songs than the cap, but those counted go on', async () => {
    const store = memoryPlayStore(Array.from({ length: PLAY.maxSongs }, (_, i) => counted(null, `s-${i}`, 'player', 0)));
    const lim = new AddressLimiter(PLAY);
    assert.equal((await handlePlays(post({ song: 'new-1', from: 'player' }), store, lim, 'a')).status, 409);
    assert.equal((await handlePlays(post({ song: 's-3', from: 'player' }), store, lim, 'b')).status, 200);
    assert.equal((await store.get('s-3'))!.player, 2);
});

test('the most played first', () => {
    const r = ranked([counted(null, 'b', 'radio', 0), { song: 'c', player: 2, radio: 1, first: 0, last: 0 }, counted(null, 'a', 'player', 0)]);
    assert.deepEqual(r.map((x) => x.song), ['c', 'a', 'b']);
});
