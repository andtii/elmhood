// The Worker's friends (deploy/cloudflare/src/friends.ts) on a real SQLite, as D1 is one: the same
// steps on it and on the memory store the rules are tested with must come out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { makeSchema } from '../../deploy/cloudflare/src/players.ts';
import { d1FriendStore, forgetFriends, makeFriendsSchema } from '../../deploy/cloudflare/src/friends.ts';
import { ASK_KEEP_S, friendsReply, memoryFriendStore, type FriendStore } from '../../packages/protocol/src/friends.ts';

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
    const batch = async (list: ReturnType<typeof prepare>[]) => {
        db.exec('BEGIN');
        try { for (const s of list) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    };
    return { prepare, batch } as unknown as Parameters<typeof d1FriendStore>[0];
}

const PEOPLE = ['ann', 'bo', 'cia', 'dan'].map((n) => ({ pid: `p_${n}`, name: n, look: '', kind: 'account' as const }));

async function both() {
    const db = new DatabaseSync(':memory:');
    const D = d1(db);
    await makeSchema(D);
    await makeFriendsSchema(D);
    for (const p of PEOPLE) db.prepare(`INSERT INTO players (id, pid, kind, name, name_key, name_changed, look, created, last_seen) VALUES (?, ?, ?, ?, ?, 0, '', 0, 0)`).run(`id-${p.name}`, p.pid, p.kind, p.name, p.name);
    return { db, D, stores: [memoryFriendStore(() => PEOPLE), d1FriendStore(D)] as FriendStore[] };
}

const view = async (s: FriendStore, pid: string, sec: number) => {
    const r = await friendsReply(s, pid, 'k', sec);
    return { ...r, pass: undefined };
};

test('friends in D1 answer as the memory store does', async () => {
    const { stores } = await both();
    const steps: [string, (s: FriendStore) => Promise<void>][] = [
        ['ann asks bo', (s) => s.ask('p_ann', 'p_bo', NOW)],
        ['ann asks cia', (s) => s.ask('p_ann', 'p_cia', NOW + 1)],
        ['cia says no', (s) => s.refuse('p_ann', 'p_cia', NOW + 2)],
        ['bo and ann are friends', (s) => s.befriend('p_bo', 'p_ann', NOW + 3)],
        ['dan asks ann', (s) => s.ask('p_dan', 'p_ann', NOW + 4)],
        ['ann blocks dan', (s) => s.block('p_ann', 'p_dan', NOW + 5)],
        ['cia and bo', (s) => s.befriend('p_cia', 'p_bo', NOW + 6)],
    ];
    for (const [what, step] of steps) {
        for (const s of stores) await step(s);
        for (const p of PEOPLE) {
            const [m, d] = await Promise.all(stores.map((s) => view(s, p.pid, NOW + 10)));
            assert.deepEqual(d, m, `${what}: ${p.name}`);
        }
        const [m, d] = await Promise.all(stores.map((s) => s.refusedAt('p_ann', 'p_cia')));
        assert.equal(d, m, `${what}: cia's no`);
    }
    for (const s of stores) {
        assert.equal(await s.isFriend('p_ann', 'p_bo'), true);
        assert.equal(await s.isFriend('p_bo', 'p_ann'), true);
        assert.equal(await s.blocks('p_ann', 'p_dan'), true);
        assert.equal(await s.blocks('p_dan', 'p_ann'), false);
        assert.equal(await s.asking('p_dan', 'p_ann', 0), false);
        await s.part('p_ann', 'p_bo');
        assert.equal(await s.isFriend('p_bo', 'p_ann'), false);
    }
});

test('friends in D1: the daily cron forgets old requests and players who are gone', async () => {
    const { db, D, stores } = await both();
    const s = stores[1]!;
    await s.ask('p_ann', 'p_bo', NOW - ASK_KEEP_S - 10);
    await s.befriend('p_cia', 'p_dan', NOW);
    await s.block('p_bo', 'p_dan', NOW);
    db.prepare(`DELETE FROM players WHERE pid = 'p_dan'`).run();
    await forgetFriends(D, NOW);
    const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
    assert.equal(count('friend_asks'), 0);
    assert.equal(count('friends'), 0);
    assert.equal(count('blocks'), 0);
});
