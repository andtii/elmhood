import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handQuota, keepQuota, QUOTA_KEY, quotaOf } from './busQuotaKeep.ts';
import type { Order } from './jointoken.ts';

function io() {
    const store = new Map<string, string>(), orders: { o: Order; body?: string }[] = [];
    return {
        store, orders,
        get: async (k: string) => store.get(k),
        put: async (k: string, v: string) => { store.set(k, v); },
        sign: async (t: string) => `signed(${t.length})`,
        order: async (o: Order, body?: string) => { orders.push({ o, body }); return { status: 200, text: '{"ok":true}' }; },
    };
}
const at = (iso: string) => Date.parse(iso);

test('the counts a reply carries are kept, never lowered within a day', async () => {
    const x = io();
    await keepQuota(x, '{"day":"20261214","krono":10,"skane":2}');
    await keepQuota(x, '{"day":"20261214","krono":4,"skane":5}');      // a server restarted without them
    assert.deepEqual(JSON.parse(x.store.get(QUOTA_KEY)!), { day: '20261214', krono: 10, skane: 5 });
    await keepQuota(x, '{"day":"20261215","krono":1,"skane":0}');      // a new day
    assert.deepEqual(JSON.parse(x.store.get(QUOTA_KEY)!), { day: '20261215', krono: 1, skane: 0 });
    for (const bad of [null, '', 'x', '{"day":"2026-12-15","krono":1,"skane":0}', '{"day":"20261215","krono":-1,"skane":0}', '{"day":"20261215","krono":"9","skane":0}']) {
        await keepQuota(x, bad);
        assert.deepEqual(JSON.parse(x.store.get(QUOTA_KEY)!), { day: '20261215', krono: 1, skane: 0 });
    }
});

test('a server that has just started gets today\'s counts, signed; yesterday\'s it doesn\'t', async () => {
    const x = io();
    x.store.set(QUOTA_KEY, '{"day":"20261214","krono":700,"skane":30}');
    assert.equal(await handQuota(x, at('2026-12-14T20:00:00Z')), true);
    assert.equal(x.orders.length, 1);
    assert.equal(x.orders[0].o.act, 'quota');
    assert.deepEqual(quotaOf(x.orders[0].body), { day: '20261214', krono: 700, skane: 30 });
    // after Swedish midnight they are yesterday's
    assert.equal(await handQuota(x, at('2026-12-14T23:00:00Z')), false);
    assert.equal(x.orders.length, 1);
    assert.equal(await handQuota(io(), at('2026-12-14T20:00:00Z')), false);
});
