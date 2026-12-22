import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handBack, keepRounds, SAVE_KEY, type KeeperIo } from './gameSave.ts';
import { SAVE_FRESH_MS, type GamesSave } from './games.ts';
import type { Order } from './jointoken.ts';

const NOW = 1_800_000_000_000;

const save = (rounds: number, at = NOW): string => JSON.stringify({
    v: 1, at,
    rounds: Array.from({ length: rounds }, () => ({ board: 'nine', host: 'p_a', hostName: 'Ann', hole: 2, turn: 'p_a', wind: null, shelter: 0.5, players: [] })),
} satisfies GamesSave);

/** A made-up server and storage: `answer` says what each order gets. */
function io(answer: (o: Order, body?: string) => { status: number; text: string } | null) {
    const store = new Map<string, string>();
    const sent: { o: Order; body?: string }[] = [];
    const x: KeeperIo = {
        order: async (o, body) => { sent.push({ o, body }); return answer(o, body); },
        sign: async (text) => `sum(${text.length})`,
        get: async (k) => store.get(k),
        put: async (k, v) => { store.set(k, v); },
        delete: async (k) => { store.delete(k); },
    };
    return { x, store, sent };
}

test('the rounds being played are kept, and asked for again', async () => {
    const t = io(() => ({ status: 200, text: save(2) }));
    assert.equal(await keepRounds(t.x), true);
    assert.equal(t.store.get(SAVE_KEY), save(2));
    assert.deepEqual(t.sent[0].o, { act: 'games' });
});

test('no rounds: the old save goes and nothing is asked again', async () => {
    const t = io(() => ({ status: 200, text: save(0) }));
    t.store.set(SAVE_KEY, save(1));
    assert.equal(await keepRounds(t.x), false);
    assert.equal(t.store.has(SAVE_KEY), false);
});

test('a server that does not answer leaves the last save as it was', async () => {
    for (const answer of [null, { status: 403, text: 'no\n' }, { status: 200, text: 'not json' }]) {
        const t = io(() => answer);
        t.store.set(SAVE_KEY, save(1));
        assert.equal(await keepRounds(t.x), false);
        assert.equal(t.store.get(SAVE_KEY), save(1));
    }
});

test('a new server gets the fresh save, signed, once', async () => {
    const t = io((o) => (o.act === 'restore' ? { status: 200, text: '{"ok":true,"rounds":1}' } : null));
    t.store.set(SAVE_KEY, save(1, NOW - 30000));
    assert.equal(await handBack(t.x, NOW), 1);
    assert.deepEqual(t.sent[0], { o: { act: 'restore', sum: `sum(${save(1, NOW - 30000).length})` }, body: save(1, NOW - 30000) });
    assert.equal(t.store.has(SAVE_KEY), false);
    assert.equal(await handBack(t.x, NOW), 0);                 // nothing left for another server
    assert.equal(t.sent.length, 1);
});

test('a stale or empty save is dropped, not handed back', async () => {
    for (const text of [save(1, NOW - SAVE_FRESH_MS - 1), save(0), 'garbage']) {
        const t = io(() => ({ status: 200, text: '{"ok":true,"rounds":1}' }));
        t.store.set(SAVE_KEY, text);
        assert.equal(await handBack(t.x, NOW), 0);
        assert.equal(t.sent.length, 0);
        assert.equal(t.store.has(SAVE_KEY), false);
    }
});

test('a server that refuses the save takes nothing back', async () => {
    const t = io(() => ({ status: 403, text: 'no\n' }));
    t.store.set(SAVE_KEY, save(1));
    assert.equal(await handBack(t.x, NOW), 0);
});

test('a save with only a match in it is kept and handed back like rounds', async () => {
    const text = JSON.stringify({ v: 1, at: NOW, rounds: [], matches: [{ board: 'paradis', kind: 'innebandy', host: 'p_a', hostName: 'Ann', seats: ['p_a', ''], state: [1, 2] }] } satisfies GamesSave);
    const t = io((o) => o.act === 'games' ? { status: 200, text } : { status: 200, text: '{"ok":true,"rounds":1}' });
    assert.equal(await keepRounds(t.x), true);
    assert.equal(t.store.get(SAVE_KEY), text);
    assert.equal(await handBack(t.x, NOW + 1000), 1);
    assert.equal(t.sent[1].body, text);
});

test('a save with only a pool table in it is kept and handed back like rounds', async () => {
    const text = JSON.stringify({ v: 1, at: NOW, rounds: [], games: [{ kind: 'pool', board: 'krogen', host: 'p_a', hostName: 'Ann', seats: ['p_a'], state: '{}' }] } satisfies GamesSave);
    const t = io((o) => o.act === 'games' ? { status: 200, text } : { status: 200, text: '{"ok":true,"rounds":1}' });
    assert.equal(await keepRounds(t.x), true);
    assert.equal(await handBack(t.x, NOW + 1000), 1);
    assert.equal(t.sent[1].body, text);
});

test('the scores that come with the rounds are handed on, also when no round is left, and never cost the save', async () => {
    const results = [{ game: 'bowling', pid: 'p_a', name: 'Ann', guest: false, score: 120, at: NOW / 1000 }];
    const heard: unknown[] = [];
    const over = io(() => ({ status: 200, text: JSON.stringify({ ...JSON.parse(save(0)), results }) }));
    assert.equal(await keepRounds(over.x, async (r) => { heard.push(...r); }), false);
    assert.deepEqual(heard, results);
    const on = io(() => ({ status: 200, text: JSON.stringify({ ...JSON.parse(save(1)), results }) }));
    assert.equal(await keepRounds(on.x, async () => { throw new Error('storage'); }), true);
    assert.equal(on.store.has(SAVE_KEY), true);
});
