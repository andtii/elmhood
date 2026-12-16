import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonReply, notOurs } from './api.ts';

const post = (headers: Record<string, string>) => new Request('https://elmhood.com/api/x', { method: 'POST', body: '{}', headers });

test('what our own page sends is let through, anything else is refused with a reason', async () => {
    const ok = { 'content-type': 'application/json; charset=utf-8', origin: 'https://elmhood.com' };
    assert.equal(notOurs(post(ok)), null);
    for (const [headers, status] of [
        [{ ...ok, 'content-type': 'text/plain' }, 415],
        [{ ...ok, origin: 'https://example.com' }, 403],
        [{ ...ok, origin: 'null' }, 403],
        [{ 'content-type': 'application/json' }, 403],
    ] as const) assert.equal(notOurs(post(headers))!.status, status, JSON.stringify(headers));
    assert.deepEqual(await notOurs(post({ ...ok, origin: 'https://example.com' }))!.json(), { error: 'Fel ursprung.' });
});

test('an answer is JSON nobody keeps, with the headers one adds', async () => {
    const r = jsonReply({ a: 'å' }, 201, { 'set-cookie': 'x=1' });
    assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('cache-control'), r.headers.get('set-cookie')], [201, 'application/json; charset=utf-8', 'no-store', 'x=1']);
    assert.deepEqual(await r.json(), { a: 'å' });
});
