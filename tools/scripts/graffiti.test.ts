// The graffiti wall: the rules (packages/protocol/src/graffiti.ts), and the Worker's store on a real
// SQLite, as D1 is one, against the memory one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { makeSchema } from '../../deploy/cloudflare/src/players.ts';
import { d1TagStore, forgetTags, GRAFFITI_SCHEMA } from '../../deploy/cloudflare/src/graffiti.ts';
import {
    freeSlot, handleGraffiti, memoryTagStore, PARTS_MOST, readParts, SLOTS, STENCILS, TAG_COLOURS, TAG_GRID, TAG_KEEP_S, TAG_SIZES, TAG_TURNS, tagStrength, tagWords,
    type GraffitiReply, type TagPart, type TagStore,
} from '../../packages/protocol/src/graffiti.ts';
import { SESSION_COOKIE, type PlayerStore } from '../../packages/protocol/src/accounts.ts';
import { sha256Hex } from '../../packages/protocol/src/jointoken.ts';
import { d1 } from './d1Sqlite.ts';

// a Tuesday, 13:00 in Älmhult
const NOW = Date.UTC(2026, 11, 22, 12) / 1000, DAY = 24 * 3600;
const PEOPLE = [{ pid: 'p_ann', name: 'Ann' }, { pid: 'p_bo', name: 'Bo' }, ...Array.from({ length: 30 }, (_, i) => ({ pid: `p_${i}`, name: `N${i}` }))];
const STAR: TagPart = { s: 0, c: 0, z: 1, t: 1, x: 3, y: 3 };

async function both() {
    const db = new DatabaseSync(':memory:'), D = d1(db);
    await makeSchema(D);
    for (const s of [...GRAFFITI_SCHEMA, ...GRAFFITI_SCHEMA]) db.exec(s);   // twice: no harm
    for (const p of PEOPLE) db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, 'account', ?, ?, 0, '', 0, 0)`).run(`id-${p.pid}`, p.pid, p.name, p.pid);
    const count = () => (db.prepare('SELECT COUNT(*) AS n FROM graffiti').get() as { n: number }).n;
    return { D, count, stores: { memory: memoryTagStore(() => PEOPLE), d1: d1TagStore(D) } as Record<string, TagStore> };
}

/** Asking as somebody signed in, at a moment. */
async function asker(store: TagStore) {
    const who: Record<string, object> = {
        [await sha256Hex('guest')]: { pid: 'p_g', kind: 'guest' },
        [await sha256Hex('bad')]: { pid: 'p_bad', kind: 'account', bannedUntil: NOW * 2, bannedWhy: 'x' },
    };
    for (const p of PEOPLE) who[await sha256Hex(p.pid)] = { ...p, kind: 'account' };
    const players = { bySession: async (h: string) => who[h] ?? null } as unknown as PlayerStore;
    return async (as: string, body?: unknown, at = NOW, over: Record<string, string> = {}) => {
        const headers: Record<string, string> = { ...(as ? { cookie: `${SESSION_COOKIE}=${as}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json', origin: 'https://x.test' }), ...over };
        const r = await handleGraffiti(new Request('https://x.test/api/graffiti', { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), players, store, {}, at * 1000);
        return { status: r.status, ...((await r.json()) as Partial<GraffitiReply> & { error?: string; code?: string }) };
    };
}
const spray = (slot = 3, parts: unknown = [STAR]) => ({ act: 'spray', slot, parts });

test('a tag is seen by everybody alike, one a day each, also when asked anew', async () => {
    const { stores } = await both();
    for (const [name, store] of Object.entries(stores)) {
        const ask = await asker(store);
        assert.deepEqual(await ask(''), { status: 200, tags: [], can: false, done: false }, name);
        const mine = await ask('p_ann', spray());
        assert.equal(mine.status, 200);
        assert.deepEqual(mine.tags, [{ id: mine.tags![0]!.id, pid: 'p_ann', name: 'Ann', at: NOW, slot: 3, parts: [STAR] }]);
        for (const as of ['p_ann', 'p_bo', 'guest', '']) assert.deepEqual((await ask(as)).tags, mine.tags, `${name}: ${as || 'nobody'}`);
        assert.deepEqual([(await ask('p_ann')).done, (await ask('p_bo')).done, (await ask('guest')).can], [true, false, false]);
        assert.equal((await ask('p_ann', spray(4))).status, 409, 'one a day');
        // the day is Älmhult's: 23:30 is the same day, half past midnight the next
        assert.equal((await ask('p_ann', spray(4), NOW + 10.5 * 3600)).status, 409);
        assert.equal((await ask('p_ann', spray(4), NOW + 11.5 * 3600)).status, 200);
        assert.equal((await ask('p_bo', spray(3))).code, 'taken', 'Ann has that place');
        assert.equal((await ask('p_bo')).done, false, 'which cost Bo nothing');
    }
});

test('it fades and is gone after a week', async () => {
    assert.deepEqual([0, DAY, TAG_KEEP_S - 1, TAG_KEEP_S].map((a) => +tagStrength(NOW, NOW + a).toFixed(2)), [1, 1, 0.2, 0]);
    let last = 1;
    for (let d = 1; d <= 7; d += 0.5) { const k = tagStrength(NOW, NOW + d * DAY); assert.ok(k <= last); last = k; }
    const { stores, D, count } = await both();
    for (const store of Object.values(stores)) {
        const ask = await asker(store);
        await ask('p_ann', spray());
        assert.equal((await ask('', undefined, NOW + TAG_KEEP_S - 1)).tags!.length, 1);
        assert.equal((await ask('', undefined, NOW + TAG_KEEP_S)).tags!.length, 0);
        assert.equal((await ask('p_bo', spray(3), NOW + TAG_KEEP_S)).status, 200, 'its place is free again');
    }
    await forgetTags(D, NOW + 2 * TAG_KEEP_S);
    assert.equal(count(), 0);
});

test('one takes away only their own, and the day stays used', async () => {
    const { stores } = await both();
    for (const store of Object.values(stores)) {
        const ask = await asker(store);
        const id = (await ask('p_ann', spray())).tags![0]!.id;
        assert.equal((await ask('p_bo', { act: 'remove', id })).status, 403);
        assert.equal((await ask('p_ann', { act: 'remove', id: 999 })).status, 404);
        const r = await ask('p_ann', { act: 'remove', id });
        assert.deepEqual([r.tags, r.done], [[], true]);
        assert.equal((await ask('p_ann', spray(5))).status, 409);
        assert.deepEqual((await store.of('p_ann')).map((t) => t.parts), [[]], 'its stencils are forgotten');
        assert.equal((await ask('p_bo', spray(3))).status, 200);
    }
});

test('members only, from our own page', async () => {
    for (const store of Object.values((await both()).stores)) {
        const ask = await asker(store);
        assert.deepEqual([(await ask('guest', spray())).code, (await ask('', spray())).code, (await ask('bad', spray())).status], ['guest', 'signin', 403]);
        assert.equal((await ask('p_ann', spray(), NOW, { origin: 'https://evil.test' })).status, 403);
        assert.equal((await ask('p_ann', spray(), NOW, { 'content-type': 'text/plain' })).status, 415);
        assert.equal((await ask('')).tags!.length, 0);
    }
});

test('what is not of the lists is refused', async () => {
    const { stores } = await both();
    const bad: unknown[] = [
        [], 'x', null, [null], [{}], Array(PARTS_MOST + 1).fill(STAR), [{ ...STAR, s: STENCILS.length }], [{ ...STAR, s: -1 }], [{ ...STAR, s: '0' }], [{ ...STAR, s: 0.5 }],
        [{ ...STAR, c: TAG_COLOURS.length }], [{ ...STAR, z: TAG_SIZES.length }], [{ ...STAR, z: 99 }], [{ ...STAR, t: TAG_TURNS.length }], [{ ...STAR, x: TAG_GRID }], [{ ...STAR, y: -1 }], [STAR, { ...STAR, x: NaN }],
    ];
    for (const store of Object.values(stores)) {
        const ask = await asker(store);
        for (const p of bad) assert.equal((await ask('p_ann', spray(3, p))).status, 400, JSON.stringify(p));
        for (const slot of [-1, SLOTS, 1.5, '3', null]) assert.equal((await ask('p_ann', { act: 'spray', slot, parts: [STAR] })).status, 400, String(slot));
        for (const b of ['{', '[]', { act: 'draw', slot: 1, parts: [STAR] }, {}]) assert.equal((await ask('p_ann', b)).status, 400);
        assert.equal((await ask('p_ann', spray(3, [STAR, 'x'.repeat(1100)]))).status, 413);
        assert.equal((await ask('p_ann')).done, false);
        assert.equal((await ask('p_ann', spray(3, Array(PARTS_MOST).fill(STAR)))).status, 200);
    }
    // nothing else a page sends along is kept
    assert.deepEqual(readParts([{ ...STAR, text: 'hej' }]), [STAR]);
    assert.equal(tagWords([STAR, { ...STAR, s: 8, c: 5 }]), 'röd stjärna, blå älg');
    assert.equal(tagWords([{ ...STAR, s: 1 }, { ...STAR, s: 5, c: 3 }]), 'rött hjärta, grönt löv');
});

test('a full wall: the oldest makes way once it has been up a day', async () => {
    for (const store of Object.values((await both()).stores)) {
        const ask = await asker(store);
        for (let i = 0; i < SLOTS; i++) assert.equal((await ask(`p_${i}`, spray(i), NOW + i)).status, 200);
        assert.equal((await ask('p_ann', spray(7), NOW + 100)).status, 409);
        const r = await ask('p_ann', spray(7), NOW + DAY + 1);
        assert.equal(r.tags!.length, SLOTS);
        assert.equal(r.tags!.find((t) => t.pid === 'p_ann')!.slot, 0);
    }
});

test('a player who is gone has no tags, and forgetting takes them at once', async () => {
    const { stores } = await both();
    for (const store of Object.values(stores)) {
        assert.ok(await store.put({ pid: 'p_gone', day: '20261222', at: NOW, slot: 1, parts: [STAR] }));
        assert.ok(await store.put({ pid: 'p_ann', day: '20261222', at: NOW, slot: 2, parts: [STAR] }));
        assert.deepEqual((await store.live(NOW)).map((t) => t.pid), ['p_ann']);
        await store.forget('p_ann');
        assert.deepEqual([await store.live(NOW), await store.of('p_ann')], [[], []]);
    }
});

test('the nearest empty place', () => {
    assert.equal(freeSlot([], 5), 5);
    assert.equal(freeSlot([{ slot: 5 }], 5), 17, 'above or below it first');
    assert.equal(freeSlot([{ slot: 5 }, { slot: 17 }], 5), 4);
    assert.equal(freeSlot(Array.from({ length: SLOTS }, (_, slot) => ({ slot })), 5), -1);
});
