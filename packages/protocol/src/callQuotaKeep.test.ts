import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handQuota, keepQuota, QUOTA_KEY, quotaOf } from './callQuotaKeep.ts';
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

/** counts as they are sent, and as a server from before the planes were counted sent them */
const sent = (day: string, calls: Record<string, number>) => JSON.stringify({ day, calls: Object.entries(calls).map(([feed, n]) => ({ feed, n })) });

test('the counts a reply carries are kept, never lowered within a day', async () => {
    const x = io(), kept = () => { const q = quotaOf(x.store.get(QUOTA_KEY))!; return [q.day, Object.fromEntries(q.calls.map((c) => [c.feed, c.n]))]; };
    await keepQuota(x, '{"day":"20261214","krono":10,"skane":2}');
    assert.deepEqual(kept(), ['20261214', { krono: 10, skane: 2 }]);
    await keepQuota(x, sent('20261214', { krono: 4, skane: 5, 'adsb.lol': 7 }));      // a server restarted without them
    assert.deepEqual(kept(), ['20261214', { krono: 10, skane: 5, 'adsb.lol': 7 }]);
    await keepQuota(x, sent('20261215', { krono: 1 }));      // a new day
    assert.deepEqual(kept(), ['20261215', { krono: 1 }]);
    for (const bad of [null, '', 'x', sent('2026-12-15', { krono: 9 }), sent('20261215', { krono: -1 }), sent('20261215', { 'KRONO ': 9 }), '{"day":"20261215","krono":"9","skane":0}', '{"day":"20261215","calls":[null]}']) {
        await keepQuota(x, bad);
        assert.deepEqual(kept(), ['20261215', { krono: 1 }]);
    }
});

test('a server that has just started gets today\'s counts, signed; yesterday\'s it doesn\'t', async () => {
    const x = io();
    x.store.set(QUOTA_KEY, '{"day":"20261214","krono":700,"skane":30}');
    assert.equal(await handQuota(x, at('2026-12-14T20:00:00Z')), true);
    assert.equal(x.orders.length, 1);
    assert.equal(x.orders[0].o.act, 'quota');
    assert.deepEqual(quotaOf(x.orders[0].body), { day: '20261214', calls: [{ feed: 'krono', n: 700 }, { feed: 'skane', n: 30 }] });
    // after Swedish midnight they are yesterday's
    assert.equal(await handQuota(x, at('2026-12-14T23:00:00Z')), false);
    assert.equal(x.orders.length, 1);
    assert.equal(await handQuota(io(), at('2026-12-14T20:00:00Z')), false);
});
