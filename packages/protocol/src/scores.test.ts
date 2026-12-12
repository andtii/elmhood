import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryPlayerStore, PLAIN, SESSION_COOKIE, type PlayerRow } from './accounts.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { handleScores, memoryScoreStore, mergeTop, SCORE, SCORES_PATH, type ScoresReply } from './scores.ts';

const T0 = 1_800_000_000_000;

async function hall(...who: [string, PlayerKind][]) {
    const players = memoryPlayerStore();
    for (const [name, kind] of who) {
        const p: PlayerRow = { id: `id-${name}`, pid: `p_${name}`, kind, name, nameKey: name.toLowerCase(), look: '', ...PLAIN };
        await players.create(p, await sha256Hex(`secret-${name}`), T0 / 1000);
    }
    const store = memoryScoreStore();
    let now = T0;
    const post = async (as: string, body: unknown, extra: Record<string, string> = {}) => {
        const req = new Request(`https://elmhood.com${SCORES_PATH}`, {
            method: 'POST',
            headers: { cookie: `${SESSION_COOKIE}=secret-${as}`, 'content-type': 'application/json', origin: 'https://elmhood.com', ...extra },
            body: JSON.stringify(body),
        });
        const res = await handleScores(req, players, store, {}, now);
        return { status: res.status, body: (await res.json()) as ScoresReply & { error?: string } };
    };
    const get = async () => (await (await handleScores(new Request(`https://elmhood.com${SCORES_PATH}`), players, store, {}, now)).json()) as ScoresReply;
    return { post, get, players, later: (s: number) => { now += s * 1000; } };
}

test('scores: one entry per player, their best, best first', () => {
    let l = mergeTop([], { pid: 'a', name: 'ann', score: 50, at: 1 });
    l = mergeTop(l, { pid: 'b', name: 'bo', score: 80, at: 2 });
    l = mergeTop(l, { pid: 'a', name: 'ann', score: 40, at: 3 });
    assert.deepEqual(l.map((e) => [e.pid, e.score]), [['b', 80], ['a', 50]]);
    l = mergeTop(l, { pid: 'a', name: 'Ann', score: 90, at: 4 });
    assert.deepEqual(l.map((e) => [e.name, e.score]), [['Ann', 90], ['bo', 80]]);
    // a tie: the earlier stays ahead
    l = mergeTop(l, { pid: 'c', name: 'cia', score: 80, at: 5 });
    assert.deepEqual(l.map((e) => e.pid), ['a', 'b', 'c']);
    for (let i = 0; i < 20; i++) l = mergeTop(l, { pid: `x${i}`, name: 'x', score: 100 + i, at: 6 });
    assert.equal(l.length, SCORE.keep);
    assert.equal(l[0]!.score, 119);
});

test('scores: the name is the player\'s own, guests too; the place comes back', async () => {
    const h = await hall(['ann', 'guest'], ['bo', 'account']);
    const a = await h.post('ann', { game: 'tegelkross', score: 1200, name: 'NOT ME' });
    assert.equal(a.status, 200);
    assert.equal(a.body.place, 1);
    assert.deepEqual(a.body.top.tegelkross!.map((e) => [e.name, e.score]), [['ann', 1200]]);
    h.later(10);
    const b = await h.post('bo', { game: 'tegelkross', score: 3000 });
    assert.equal(b.body.place, 1);
    assert.deepEqual((await h.get()).top.tegelkross!.map((e) => e.name), ['bo', 'ann']);
});

test('scores: refused without a session, from elsewhere, for an unknown game or a strange score, too often', async () => {
    const h = await hall(['ann', 'account']);
    assert.equal((await h.post('nobody', { game: 'algen', score: 5 })).status, 401);
    assert.equal((await h.post('ann', { game: 'algen', score: 5 }, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await h.post('ann', { game: 'pong', score: 5 })).status, 400);
    for (const score of [0, -3, 2.5, SCORE.max + 1, '9']) assert.equal((await h.post('ann', { game: 'algen', score })).status, 400);
    assert.equal((await h.post('ann', { game: 'algen', score: 5 })).status, 200);
    assert.equal((await h.post('ann', { game: 'algen', score: 6 })).status, 429);
    h.later(SCORE.gapMs / 1000);
    assert.equal((await h.post('ann', { game: 'algen', score: 6 })).status, 200);
});

test('scores: a banned player can\'t, and old entries go', async () => {
    const h = await hall(['ann', 'account'], ['bo', 'account']);
    assert.equal((await h.post('ann', { game: 'luftpuck', score: 7 })).status, 200);
    h.players.rows.players.find((p) => p.pid === 'p_bo')!.bannedUntil = T0 / 1000 + 3600;
    assert.equal((await h.post('bo', { game: 'luftpuck', score: 7 })).status, 403);
    h.later(SCORE.keepS + 1);
    assert.deepEqual((await h.get()).top, {});
});
