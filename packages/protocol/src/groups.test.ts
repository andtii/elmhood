import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryPlayerStore, PLAIN, SESSION_COOKIE, type PlayerRow } from './accounts.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { memoryFriendStore } from './friends.ts';
import { forgetOldLines, GROUP_BURST, GROUP_KEEP_S, GROUP_LINES, GROUP_MOST, GROUPS_PATH, handleGroups, memoryGroupStore, type GroupRequest, type GroupsReply } from './groups.ts';
import { WordFilter } from './wordfilter.ts';

const KEY = 'test-key';
const T0 = 1_800_000_000_000;

async function town(...who: [string, PlayerKind][]) {
    const players = memoryPlayerStore();
    for (const [name, kind] of who) {
        const p: PlayerRow = { id: `id-${name}`, pid: `p_${name}`, kind, name, nameKey: name.toLowerCase(), look: '', ...PLAIN };
        await players.create(p, await sha256Hex(`secret-${name}`), T0 / 1000);
    }
    const friends = memoryFriendStore(() => players.rows.players);
    const groups = memoryGroupStore(() => players.rows.players);
    const filter = new WordFilter('blorp');
    let now = T0;
    const call = async (as: string, r?: GroupRequest | string) => {
        const url = `https://elmhood.com${GROUPS_PATH}${typeof r === 'string' ? r : ''}`;
        const req = new Request(url, r && typeof r === 'object'
            ? { method: 'POST', headers: { cookie: `${SESSION_COOKIE}=secret-${as}`, 'content-type': 'application/json', origin: 'https://elmhood.com' }, body: JSON.stringify(r) }
            : { headers: { cookie: `${SESSION_COOKIE}=secret-${as}` } });
        const res = await handleGroups(req, players, groups, friends, { key: KEY, blocked: (t) => filter.hit(t) }, now);
        return { status: res.status, body: (await res.json()) as GroupsReply & { error?: string; code?: string } };
    };
    const befriend = (a: string, b: string) => friends.befriend(`p_${a}`, `p_${b}`, now / 1000);
    return { call, friends, groups, befriend, later: (s: number) => { now += s * 1000; }, now: () => now };
}

test('groups: friends make one, write, and read what was written while away', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account'], ['cia', 'account']);
    await t.befriend('ann', 'bo');
    await t.befriend('ann', 'cia');
    const made = await t.call('ann', { act: 'make', name: 'Bokklubben', pids: ['p_bo', 'p_cia'] });
    assert.equal(made.status, 200);
    const g = made.body.groups[0]!;
    assert.equal(g.name, 'Bokklubben');
    assert.deepEqual(g.members.map((m) => m.name), ['ann', 'bo', 'cia']);
    // the pass names the group and its members
    const pass = JSON.parse(Buffer.from(made.body.pass!.split('.')[0]!, 'base64url').toString());
    assert.deepEqual(pass.groups, [{ id: g.id, members: ['p_ann', 'p_bo', 'p_cia'] }]);
    // bo and cia aren't friends, and still write to each other here
    assert.equal((await t.call('bo', { act: 'say', group: g.id, text: '  hej   på er\n' })).status, 200);
    t.later(10);
    const said = await t.call('cia', { act: 'say', group: g.id, text: 'hej bo' });
    assert.deepEqual(said.body.lines!.map((l) => [l.n, l.name, l.text]), [[1, 'bo', 'hej på er'], [2, 'cia', 'hej bo']]);
    assert.equal(said.body.pass, undefined); // a line changes no pass
    // ann was away: she reads both, then only what is new
    assert.equal((await t.call('ann', `?id=${g.id}&after=0`)).body.lines!.length, 2);
    assert.equal((await t.call('ann')).body.groups[0]!.last, 2);
    assert.deepEqual((await t.call('ann', `?id=${g.id}&after=1`)).body.lines!.map((l) => l.n), [2]);
});

test('groups: only friends go in, only members read and write, the maker removes', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account'], ['cia', 'account'], ['gus', 'guest']);
    await t.befriend('ann', 'bo');
    assert.equal((await t.call('ann', { act: 'make', name: 'Hemliga', pids: ['p_cia'] })).body.error, 'Du kan bara ha vänner i gruppen.');
    assert.equal((await t.call('ann', { act: 'make', name: 'x', pids: ['p_bo'] })).status, 409); // a name too short
    assert.equal((await t.call('ann', { act: 'make', name: 'Ensam', pids: [] })).status, 409);
    assert.equal((await t.call('gus')).body.code, 'guest');
    const id = (await t.call('ann', { act: 'make', name: 'Fika', pids: ['p_bo'] })).body.groups[0]!.id;
    // cia isn't in it: can't read or write, and isn't told the lines
    assert.equal((await t.call('cia', { act: 'say', group: id, text: 'hej' })).status, 409);
    assert.equal((await t.call('cia', `?id=${id}&after=0`)).body.lines, undefined);
    // bo adds only his own friends; cia is nobody's friend of his
    assert.equal((await t.call('bo', { act: 'add', group: id, pid: 'p_cia' })).body.error, 'Du kan bara lägga till dina vänner.');
    await t.befriend('bo', 'cia');
    assert.equal((await t.call('bo', { act: 'add', group: id, pid: 'p_cia' })).status, 200);
    // only the maker removes someone else; anyone leaves
    assert.equal((await t.call('bo', { act: 'remove', group: id, pid: 'p_cia' })).status, 409);
    assert.equal((await t.call('ann', { act: 'remove', group: id, pid: 'p_cia' })).status, 200);
    assert.equal((await t.call('bo', { act: 'rename', group: id, name: 'Bos fika' })).status, 409);
    assert.equal((await t.call('ann', { act: 'rename', group: id, name: 'Fredagsfika' })).body.groups[0]!.name, 'Fredagsfika');
    // the maker leaves: the next one in makes the decisions; the last one out ends it
    await t.call('ann', { act: 'remove', group: id, pid: 'p_ann' });
    assert.equal((await t.call('bo')).body.groups[0]!.owner, 'p_bo');
    await t.call('bo', { act: 'remove', group: id, pid: 'p_bo' });
    assert.equal(await t.groups.group(id), null);
});

test('groups: at most twelve, the word filter, the rate, blocked players unread, lines kept for a while', async () => {
    const names = ['ann', ...Array.from({ length: GROUP_MOST }, (_, i) => `f${i}`)];
    const t = await town(...names.map((n): [string, PlayerKind] => [n, 'account']));
    for (const n of names.slice(1)) await t.befriend('ann', n);
    const all = names.slice(1).map((n) => `p_${n}`);
    assert.equal((await t.call('ann', { act: 'make', name: 'Alla', pids: all })).body.error, `Högst ${GROUP_MOST} i en grupp.`);
    const id = (await t.call('ann', { act: 'make', name: 'Nästan alla', pids: all.slice(0, GROUP_MOST - 1) })).body.groups[0]!.id;
    assert.equal((await t.call('ann', { act: 'add', group: id, pid: all[GROUP_MOST - 1]! })).body.error, `Högst ${GROUP_MOST} i en grupp.`);
    // a listed word reaches nobody
    assert.equal((await t.call('ann', { act: 'say', group: id, text: 'du är en BLORP' })).body.error, 'Det där går inte att skriva här.');
    // five at once, then wait
    for (let i = 0; i < GROUP_BURST; i++) assert.equal((await t.call('f0', { act: 'say', group: id, text: `rad ${i}` })).status, 200);
    assert.equal((await t.call('f0', { act: 'say', group: id, text: 'en till' })).status, 409);
    t.later(6);
    assert.equal((await t.call('f0', { act: 'say', group: id, text: 'nu går det' })).status, 200);
    // ann blocks f0: f0's lines are no longer shown to her (f0 still sees them)
    await t.friends.block('p_ann', 'p_f0', t.now() / 1000);
    assert.equal((await t.call('ann', `?id=${id}&after=0`)).body.lines!.length, 0);
    assert.equal((await t.call('f1', `?id=${id}&after=0`)).body.lines!.length, GROUP_BURST + 1);
    // only the last GROUP_LINES are kept, and none older than GROUP_KEEP_S
    for (let i = 0; i < GROUP_LINES; i++) { await t.groups.say(id, 'p_f1', `${i}`, t.now() / 1000); }
    const kept = t.groups.rows.lines.filter((l) => l.group === id);
    assert.equal(kept.length, GROUP_LINES);
    assert.equal(kept.at(-1)!.text, `${GROUP_LINES - 1}`);
    forgetOldLines(t.groups.rows, t.now() / 1000 + GROUP_KEEP_S + 1);
    assert.equal(t.groups.rows.lines.length, 0);
});

test('groups: bad requests', async () => {
    const t = await town(['ann', 'account']);
    const post = (body: string, headers: Record<string, string> = {}) => handleGroups(new Request(`https://elmhood.com${GROUPS_PATH}`, {
        method: 'POST', body, headers: { cookie: `${SESSION_COOKIE}=secret-ann`, 'content-type': 'application/json', origin: 'https://elmhood.com', ...headers },
    }), memoryPlayerStore(), t.groups, t.friends, { key: KEY }, T0);
    assert.equal((await post('{"act":"make"}', { origin: 'https://evil.example' })).status, 403);
    assert.equal((await t.call('nobody')).status, 401);
    assert.equal((await t.call('ann', { act: 'fly' } as unknown as GroupRequest)).status, 400);
    assert.equal((await t.call('ann', { act: 'make', name: 'A b', pids: 'p_x' } as unknown as GroupRequest)).status, 400);
    assert.equal((await t.call('ann', { act: 'say', group: 1.5, text: 'x' })).status, 400);
});
