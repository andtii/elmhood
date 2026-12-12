// Dots on the planned wishes: the rules (packages/protocol/src/dots.ts), and the Worker's store on a
// real SQLite, as D1 is one, against the memory one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { makeSchema } from '../../deploy/cloudflare/src/players.ts';
import { d1DotStore, forgetDots, makeDotsSchema } from '../../deploy/cloudflare/src/dots.ts';
import { DOT_KEEP_S, handleDots, memoryDotStore, type DotsReply, type DotStore } from '../../packages/protocol/src/dots.ts';
import { SESSION_COOKIE, type PlayerStore } from '../../packages/protocol/src/accounts.ts';
import { sha256Hex } from '../../packages/protocol/src/jointoken.ts';

const NOW = 1_800_000_000;

function d1(db: DatabaseSync) {
    const prepare = (sql: string) => {
        let args: SQLInputValue[] = [];
        const st = {
            bind: (...a: SQLInputValue[]) => { args = a; return st; },
            first: async () => db.prepare(sql).get(...args) ?? null,
            all: async () => ({ results: db.prepare(sql).all(...args) }),
            run: async () => db.prepare(sql).run(...args),
        };
        return st;
    };
    return { prepare, batch: async (list: ReturnType<typeof prepare>[]) => { for (const s of list) await s.run(); } } as unknown as Parameters<typeof d1DotStore>[0];
}

const PEOPLE = [{ pid: 'p_ann' }, { pid: 'p_bo' }];

async function both() {
    const db = new DatabaseSync(':memory:'), D = d1(db);
    await makeSchema(D);
    await makeDotsSchema(D);
    await makeDotsSchema(D); // again: no harm
    const add = (pid: string) => db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, 'account', ?, ?, 0, '', 0, 0)`).run(`id-${pid}`, pid, pid, pid);
    for (const p of PEOPLE) add(p.pid);
    return { db, D, stores: [memoryDotStore(() => PEOPLE), d1DotStore(D)] as DotStore[] };
}

test('dots in D1 are as in memory: one per player and wish, none of players who are gone', async () => {
    const { db, D, stores } = await both();
    for (const s of stores) {
        await s.put('p_ann', 217, NOW); await s.put('p_ann', 217, NOW + 5); await s.put('p_bo', 217, NOW); await s.put('p_ann', 230, NOW); await s.put('p_gone', 217, NOW);
        assert.deepEqual(await s.counts(), { 217: 2, 230: 1 });
        assert.deepEqual(await s.mine('p_ann'), [217, 230]);
        await s.remove('p_ann', 217); await s.remove('p_ann', 999);
        assert.deepEqual(await s.counts(), { 217: 1, 230: 1 });
    }
    await forgetDots(D, NOW + 10);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM wish_dots').get() as { n: number }).n, 2);
    await forgetDots(D, NOW + DOT_KEEP_S + 1);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM wish_dots').get() as { n: number }).n, 0);
});

test('who may put a dot', async () => {
    const who: Record<string, object> = {
        [await sha256Hex('ann')]: { pid: 'p_ann', kind: 'account' },
        [await sha256Hex('guest')]: { pid: 'p_g', kind: 'guest' },
        [await sha256Hex('bad')]: { pid: 'p_bo', kind: 'account', bannedUntil: NOW * 2, banReason: 'x' },
    };
    const players = { bySession: async (h: string) => who[h] ?? null } as unknown as PlayerStore;
    const store = memoryDotStore(() => PEOPLE);
    const ask = async (as: string, body?: unknown, over: Record<string, string> = {}) => {
        const headers: Record<string, string> = { ...(as ? { cookie: `${SESSION_COOKIE}=${as}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json', origin: 'https://x.test' }), ...over };
        const r = await handleDots(new Request('https://x.test/api/dots', { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), players, store, { planned: async () => [217] }, NOW * 1000);
        return { status: r.status, ...((await r.json()) as Partial<DotsReply> & { error?: string; code?: string }) };
    };
    assert.deepEqual(await ask(''), { status: 200, counts: {}, mine: [], can: false });
    assert.deepEqual(await ask('ann', { wish: 217, on: true }), { status: 200, counts: { 217: 1 }, mine: [217], can: true });
    assert.deepEqual(await ask('ann', { wish: 217, on: true }), { status: 200, counts: { 217: 1 }, mine: [217], can: true }, 'once');
    assert.deepEqual(await ask('guest'), { status: 200, counts: { 217: 1 }, mine: [], can: false }, 'guests see them');
    assert.equal((await ask('guest', { wish: 217, on: true })).code, 'guest');
    assert.equal((await ask('', { wish: 217, on: true })).code, 'signin');
    assert.equal((await ask('bad', { wish: 217, on: true })).status, 403);
    assert.equal((await ask('ann', { wish: 5, on: true })).status, 409, 'not on the board');
    for (const b of ['{', { wish: '217', on: true }, { wish: 217 }, null]) assert.equal((await ask('ann', b)).status, 400);
    assert.equal((await ask('ann', { wish: 217, on: false }, { origin: 'https://evil.test' })).status, 403);
    assert.equal((await ask('ann', { wish: 217, on: false }, { 'content-type': 'text/plain' })).status, 415);
    assert.deepEqual((await ask('ann', { wish: 217, on: false })).counts, {});
});
