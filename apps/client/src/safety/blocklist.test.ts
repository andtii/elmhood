import { expect, it } from 'vitest';
import { allBlocked, allMuted, block, blockedPids, fromSaved, isBlocked, isMuted, keyOf, lift, MAX_KEPT, mute, silenced, toSaved, toTell, type Kept, type ServerLists } from './blocklist.ts';

it('blocks a player by public id, and lifts it again', () => {
    let list: Kept[] = [];
    list = block(list, keyOf(4, 'p_abc'), 'Bo');
    list = block(list, keyOf(5, 'p_def'), 'Cy');
    expect(isBlocked(list, null, 'p_abc')).toBe(true);
    // the same player on another connection
    expect(isBlocked(list, null, keyOf(9, 'p_abc'))).toBe(true);
    expect(isBlocked(list, null, keyOf(4, 'p_xyz'))).toBe(false);
    expect(block(list, 'p_abc', 'Bosse')).toEqual([{ key: 'p_def', name: 'Cy' }, { key: 'p_abc', name: 'Bosse' }]);
    expect(lift(list, 'p_abc', false)).toEqual([{ key: 'p_def', name: 'Cy' }]);
    expect(lift(list, 'p_abc', true)).toEqual(list);    // a block isn't lifted as a mute
});

it('a mute only silences; a block takes its place and a mute of a blocked player changes nothing', () => {
    let list = mute([], 'p_abc', 'Bo');
    expect(isMuted(list, null, 'p_abc')).toBe(true);
    expect(isBlocked(list, null, 'p_abc')).toBe(false);
    expect(silenced(list, null, 'p_abc')).toBe(true);
    list = block(list, 'p_abc', 'Bo');
    expect(list).toEqual([{ key: 'p_abc', name: 'Bo' }]);
    expect(isMuted(list, null, 'p_abc')).toBe(false);
    expect(mute(list, 'p_abc', 'Bo')).toBe(list);
    expect(silenced(lift(mute([], 'p_x', 'X'), 'p_x', true), null, 'p_x')).toBe(false);
});

it('the account\'s lists and the device\'s count together', () => {
    const server: ServerLists = { blocked: [{ pid: 'p_srv', name: 'Di' }], muted: [{ pid: 'p_mut', name: 'Ed' }] };
    const list = block(block([], 'p_dev', 'Bo'), '#7', 'Fa');
    expect(isBlocked(list, server, 'p_srv')).toBe(true);
    expect(isMuted(list, server, 'p_mut')).toBe(true);
    expect(allBlocked(list, server).map((h) => h.key)).toEqual(['p_dev', '#7', 'p_srv']);
    expect(allMuted(mute(list, 'p_dev', 'Bo'), server)).toEqual([{ key: 'p_mut', name: 'Ed', mute: true }]);
    // the game server hears public ids only
    expect([...blockedPids(list, server)]).toEqual(['p_dev', 'p_srv']);
});

it('tells the game server only what changed', () => {
    expect(toTell(new Set(['a', 'b']), new Set())).toEqual({ block: ['a', 'b'], unblock: [] });
    expect(toTell(new Set(['b', 'c']), new Set(['a', 'b']))).toEqual({ block: ['c'], unblock: ['a'] });
    expect(toTell(new Set(['a']), new Set(['a']))).toEqual({ block: [], unblock: [] });
});

it('survives a reload, but not a player known only by the connection', () => {
    const list = mute(block([], 'p_abc', 'Bo'), keyOf(7, ''), 'Di');
    expect(isMuted(list, null, '#7')).toBe(true);
    expect(fromSaved(toSaved(mute(list, 'p_m', 'Mo')))).toEqual([{ key: 'p_abc', name: 'Bo' }, { key: 'p_m', name: 'Mo', mute: true }]);
});

it('takes whatever is in storage, the chat\'s hidden players of before too', () => {
    for (const s of [null, '', '{', '{}', '"x"', '[1,null,{"key":3},{"key":"","name":""},{"key":"#3","name":"x"}]']) expect(fromSaved(s)).toEqual([]);
    expect(fromSaved('[{"key":"p_old","name":"Bo"}]')).toEqual([{ key: 'p_old', name: 'Bo' }]);
    const many = JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ key: `p_${i}`, name: 'x' })));
    expect(fromSaved(many)).toHaveLength(MAX_KEPT);
    expect(fromSaved(many).at(-1)!.key).toBe('p_299');
});
