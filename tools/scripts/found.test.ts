// How many have found the secret place: the rules (packages/protocol/src/found.ts), and the Worker's store on a real SQLite, as D1
// is one, against the memory one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { d1FoundStore, ensureFoundSchema, forgetFound } from '../../deploy/cloudflare/src/found.ts';
import { makeSchema } from '../../deploy/cloudflare/src/players.ts';
import { SESSION_COOKIE, type PlayerStore } from '../../packages/protocol/src/accounts.ts';
import { handleFound, memoryFoundStore, type FoundReply } from '../../packages/protocol/src/found.ts';
import { sha256Hex } from '../../packages/protocol/src/jointoken.ts';
import { d1 } from './d1Sqlite.ts';

const NOW = 1_800_000_000;

test('each counts once, in the order they came, in D1 as in memory; one who is gone still counts, but not by name', async () => {
    const db = new DatabaseSync(':memory:'), D = d1(db);
    await makeSchema(D);
    await ensureFoundSchema(D);
    for (const s of [memoryFoundStore(), d1FoundStore(D)]) {
        assert.equal(await s.count(), 0);
        assert.equal(await s.mine('p_ann'), 0);
        await s.put('p_ann', NOW); await s.put('p_bo', NOW + 1); await s.put('p_ann', NOW + 2); await s.put('p_cy', NOW + 3);
        assert.deepEqual([await s.count(), await s.mine('p_ann'), await s.mine('p_bo'), await s.mine('p_cy'), await s.mine('p_x')], [3, 1, 2, 3, 0]);
    }
    for (const pid of ['p_ann', 'p_cy']) db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, 'guest', ?, ?, 0, '', 0, 0)`).run(`id-${pid}`, pid, pid, pid);
    await forgetFound(D);
    const s = d1FoundStore(D);
    assert.deepEqual([await s.count(), await s.mine('p_bo'), await s.mine('p_cy')], [3, 0, 3]);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM found WHERE pid IS NULL').get() as { n: number }).n, 1);
});

test('who is counted: a guest and an account, from our own page only; and nobody is told without having been there', async () => {
    const who: Record<string, object> = {
        [await sha256Hex('ann')]: { pid: 'p_ann', kind: 'account' },
        [await sha256Hex('guest')]: { pid: 'p_g', kind: 'guest' },
        [await sha256Hex('bad')]: { pid: 'p_bo', kind: 'account', bannedUntil: NOW * 2, banReason: 'x' },
    };
    const players = { bySession: async (h: string) => who[h] ?? null } as unknown as PlayerStore, store = memoryFoundStore();
    const ask = async (as: string, over: Record<string, string> = {}, method = 'POST', allow?: () => Promise<boolean>) => {
        const headers = { ...(as ? { cookie: `${SESSION_COOKIE}=${as}` } : {}), 'content-type': 'application/json', origin: 'https://x.test', ...over };
        const r = await handleFound(new Request('https://x.test/api/found', { method, headers, body: method === 'POST' ? '{}' : undefined }), players, store, { allow }, NOW * 1000);
        return { status: r.status, ...((await r.json()) as Partial<FoundReply>) };
    };
    assert.deepEqual(await ask('ann'), { status: 200, count: 1, mine: 1 });
    assert.deepEqual(await ask('guest'), { status: 200, count: 2, mine: 2 });
    assert.deepEqual(await ask('ann'), { status: 200, count: 2, mine: 1 });
    assert.equal((await ask('')).status, 401);
    assert.equal((await ask('bad')).status, 403);
    assert.equal((await ask('ann', { origin: 'https://evil.test' })).status, 403);
    assert.equal((await ask('ann', {}, 'GET')).status, 405);
    assert.equal((await ask('ann', {}, 'POST', async () => false)).status, 429);
    assert.equal(await store.count(), 2);
});
