import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryPlayerStore, PLAIN, SESSION_COOKIE, type PlayerRow } from './accounts.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { ARCADE_GAMES, handleScores, memoryScoreStore, mergeTop, paceLimit, PLAY_MAX_MS, SCORE, SCORE_PACE, SCORES_PATH, type ScoresReply } from './scores.ts';

const T0 = 1_800_000_000_000;

const hall = (...who: [string, PlayerKind][]) => hallWith({}, ...who);

async function hallWith(cfg: { members?: boolean }, ...who: [string, PlayerKind][]) {
    const players = memoryPlayerStore();
    for (const [name, kind] of who) {
        const p: PlayerRow = { id: `id-${name}`, pid: `p_${name}`, kind, name, nameKey: name.toLowerCase(), look: '', ...PLAIN };
        await players.create(p, await sha256Hex(`secret-${name}`), T0 / 1000);
    }
    const store = memoryScoreStore();
    let now = T0;
    // a minute of play, unless the test says how long
    const post = async (as: string, body: Record<string, unknown>, extra: Record<string, string> = {}) => {
        if (!('ms' in body)) body = { ...body, ms: 60_000 };
        const req = new Request(`https://elmhood.com${SCORES_PATH}`, {
            method: 'POST',
            headers: { cookie: `${SESSION_COOKIE}=secret-${as}`, 'content-type': 'application/json', origin: 'https://elmhood.com', ...extra },
            body: JSON.stringify(body),
        });
        const res = await handleScores(req, players, store, cfg, now);
        return { status: res.status, body: (await res.json()) as ScoresReply & { error?: string } };
    };
    const get = async () => (await (await handleScores(new Request(`https://elmhood.com${SCORES_PATH}`), players, store, cfg, now)).json()) as ScoresReply;
    return { post, get, players, store, later: (s: number) => { now += s * 1000; } };
}

test('scores: where accounts can be made, the lists are the members\' alone', async () => {
    const h = await hallWith({ members: true }, ['gus', 'guest'], ['bo', 'account']);
    // a guest's score from before (no kind) and one an account had before it was kept
    h.store.rows = { tegelkross: [{ pid: 'p_old', name: 'old', score: 9000, at: T0 / 1000 }] };
    const g = await h.post('gus', { game: 'tegelkross', score: 1200 });
    assert.equal(g.status, 403);
    assert.equal((g.body as { code?: string }).code, 'guest');
    assert.match(g.body.error!, /medlemmar/);
    assert.deepEqual((await h.get()).top, {});
    const b = await h.post('bo', { game: 'tegelkross', score: 800 });
    assert.equal(b.status, 200);
    assert.equal(b.body.place, 1);
    assert.deepEqual(b.body.top.tegelkross!.map((e) => [e.name, e.score, e.kind]), [['bo', 800, 'account']]);
    // the old entry is gone from the store too, so it never takes a member's place
    assert.deepEqual(h.store.rows.tegelkross!.map((e) => e.name), ['bo']);
    // without it, a guest is on the list as before
    const open = await hall(['gus', 'guest']);
    assert.equal((await open.post('gus', { game: 'tegelkross', score: 1200 })).status, 200);
});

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

test('scores: every game has a pace, and the limit grows with the time played up to its cap', () => {
    assert.deepEqual(Object.keys(SCORE_PACE).sort(), [...ARCADE_GAMES].sort());
    assert.equal(paceLimit('tegelkross', 0), 1_000);
    assert.equal(paceLimit('tegelkross', 60_000), 7_000);
    assert.equal(paceLimit('algen', PLAY_MAX_MS), 200_000);
    assert.ok(paceLimit('platta', PLAY_MAX_MS) <= SCORE.max);
    assert.equal(paceLimit('pong', 60_000), 0);
});

test('scores: a score more than its game could make in the time played is refused, and so is a strange time', async () => {
    const h = await hall(['ann', 'account']);
    assert.equal((await h.post('ann', { game: 'tegelkross', score: SCORE.max, ms: 60_000 })).status, 422);
    assert.equal((await h.post('ann', { game: 'tegelkross', score: 7_001, ms: 60_000 })).status, 422);
    assert.equal((await h.post('ann', { game: 'algen', score: 250_000, ms: PLAY_MAX_MS })).status, 422);
    for (const ms of [-1, 2.5, PLAY_MAX_MS + 1, '60000', null]) assert.equal((await h.post('ann', { game: 'tegelkross', score: 50, ms })).status, 400);
    assert.equal((await h.post('ann', { game: 'tegelkross', score: 50, ms: undefined })).status, 400); // no time at all
    // refused ones don't count against the rate: a real one goes in at once
    const ok = await h.post('ann', { game: 'tegelkross', score: 7_000, ms: 60_000 });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.place, 1);
});
