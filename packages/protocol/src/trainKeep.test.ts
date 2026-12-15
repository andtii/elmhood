import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handTrains, keepTrains, TRAINS_FRESH_MS, TRAINS_KEY } from './trainKeep.ts';
import type { Order } from './jointoken.ts';

function io(answer: { status: number; text: string } | null) {
    const store = new Map<string, string>(), orders: { o: Order; body?: string }[] = [];
    return {
        store, orders,
        get: async (k: string) => store.get(k),
        put: async (k: string, v: string) => { store.set(k, v); },
        delete: async (k: string) => { store.delete(k); },
        sign: async (t: string) => `signed(${t.length})`,
        order: async (o: Order, body?: string) => { orders.push({ o, body }); return answer; },
    };
}
const NOW = Date.parse('2026-12-14T15:55:00Z'), SAVE = JSON.stringify({ at: NOW, gone: [{ id: '17564', k: { go: NOW, seen: NOW } }] });

test('the trains go from the server that stops to the one that starts, signed, once', async () => {
    const x = io({ status: 200, text: SAVE });
    assert.equal(await keepTrains(x), true);
    assert.deepEqual(x.orders, [{ o: { act: 'trains' }, body: undefined }]);
    assert.equal(await handTrains(x, NOW + 20_000), true);
    assert.deepEqual(x.orders[1], { o: { act: 'settled', sum: `signed(${SAVE.length})` }, body: SAVE });
    assert.equal(x.store.size, 0);
    assert.equal(await handTrains(x, NOW + 21_000), false);
    assert.equal(x.orders.length, 2);
});

test('old ones are not handed on, nor kept', async () => {
    const x = io({ status: 200, text: SAVE });
    await keepTrains(x);
    assert.equal(await handTrains(x, NOW + TRAINS_FRESH_MS + 1), false);
    assert.equal(x.orders.length, 1);
    assert.equal(x.store.has(TRAINS_KEY), false);
});

test('a server without trains, without an answer, or of a version that knows no such order: nothing is kept', async () => {
    for (const a of [null, { status: 400, text: 'no\n' }, { status: 200, text: 'x' }, { status: 200, text: 'null' }, { status: 200, text: '{"at":0}' }, { status: 200, text: JSON.stringify({ at: NOW, x: 'å'.repeat(70_000) }) }]) {
        const x = io(a);
        assert.equal(await keepTrains(x), false);
        assert.equal(x.store.size, 0);
    }
});

test('a server that refuses them has not taken them', async () => {
    const x = io({ status: 400, text: 'unreadable\n' });
    x.store.set(TRAINS_KEY, SAVE);
    assert.equal(await handTrains(x, NOW), false);
    assert.equal(x.store.size, 0);
});
