// The Worker's friends (deploy/cloudflare/src/friends.ts) on a real SQLite, as D1 is one: the same
// steps on it and on the memory store the rules are tested with must come out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { makeSchema } from '../../deploy/cloudflare/src/players.ts';
import { d1FriendStore, d1GroupStore, forgetFriends, forgetGroups, makeFriendsSchema } from '../../deploy/cloudflare/src/friends.ts';
import { GROUP_KEEP_S, GROUP_LINES, memoryGroupStore, type GroupStore } from '../../packages/protocol/src/groups.ts';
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

test('groups in D1 answer as the memory store does, and the cron forgets', async () => {
    const { db, D } = await both();
    const stores: GroupStore[] = [memoryGroupStore(() => PEOPLE), d1GroupStore(D)];
    const ids: number[] = [];
    const steps: [string, (s: GroupStore, i: number) => Promise<void>][] = [
        ['ann makes Fika with bo and cia', async (s, i) => { ids[i] = await s.make('Fika', 'p_ann', NOW); for (const p of ['p_ann', 'p_bo', 'p_cia']) await s.join(ids[i]!, p, NOW); }],
        ['bo and cia write', async (s, i) => { await s.say(ids[i]!, 'p_bo', 'hej', NOW + 1); await s.say(ids[i]!, 'p_cia', 'hej bo', NOW + 2); }],
        ['dan comes in, ann leaves', async (s, i) => { await s.join(ids[i]!, 'p_dan', NOW + 3); await s.leave(ids[i]!, 'p_ann'); }],
        ['renamed', (s, i) => s.rename(ids[i]!, 'Fredagsfika')],
    ];
    for (const [what, step] of steps) {
        for (let i = 0; i < stores.length; i++) await step(stores[i]!, i);
        for (const p of PEOPLE) {
            const [m, d] = await Promise.all(stores.map((s) => s.groupsOf(p.pid)));
            assert.deepEqual(d, m, `${what}: ${p.name}'s groups`);
        }
        const [m, d] = await Promise.all(stores.map((s, i) => s.lines(ids[i]!, 0, GROUP_LINES, ['p_cia'])));
        assert.deepEqual(d, m, `${what}: the lines`);
        assert.deepEqual(await stores[1]!.said('p_bo', NOW), await stores[0]!.said('p_bo', NOW), `${what}: said`);
    }
    // only the last GROUP_LINES are kept
    const s = stores[1]!, id = ids[1]!;
    for (let i = 0; i < GROUP_LINES + 5; i++) await s.say(id, 'p_dan', `${i}`, NOW + 10);
    const kept = await s.lines(id, 0, 1000, []);
    assert.equal(kept.length, GROUP_LINES);
    assert.equal(kept.at(-1)!.text, `${GROUP_LINES + 4}`);
    await s.say(id, 'p_cia', 'kvar', NOW + 20);
    await s.say(id, 'p_bo', 'gammal', NOW + 20);
    // dan's account goes, and old lines: his lines and membership go, and bo makes the decisions
    db.prepare(`UPDATE group_lines SET at = ? WHERE pid = 'p_bo'`).run(NOW - GROUP_KEEP_S - 10);
    db.prepare(`DELETE FROM players WHERE pid = 'p_dan'`).run();
    await forgetGroups(D, NOW);
    assert.deepEqual((await s.lines(id, 0, 1000, [])).map((l) => l.pid), ['p_cia']);
    const g = (await s.groupsOf('p_bo'))[0]!;
    assert.deepEqual(g.members.map((m) => m.pid), ['p_bo', 'p_cia']);
    assert.equal(g.owner, 'p_bo');
    // the last ones out end it
    await s.leave(id, 'p_bo');
    await s.leave(id, 'p_cia');
    const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
    assert.equal(count('friend_groups') + count('group_lines') + count('group_members'), 0);
});
