import { expect, it } from 'vitest';
import { fromSaved, hide, isHidden, keyOf, MAX_HIDDEN, show, toSaved, type HiddenPlayer } from './hidden.ts';

it('hides a player by public id, and shows them again', () => {
    let list: HiddenPlayer[] = [];
    list = hide(list, keyOf(4, 'p_abc'), 'Bo');
    list = hide(list, keyOf(5, 'p_def'), 'Cy');
    expect(isHidden(list, 'p_abc')).toBe(true);
    // the same player on another connection
    expect(isHidden(list, keyOf(9, 'p_abc'))).toBe(true);
    expect(isHidden(list, keyOf(4, 'p_xyz'))).toBe(false);
    expect(hide(list, 'p_abc', 'Bosse')).toEqual([{ key: 'p_def', name: 'Cy' }, { key: 'p_abc', name: 'Bosse' }]);
    expect(show(list, 'p_abc')).toEqual([{ key: 'p_def', name: 'Cy' }]);
});

it('survives a reload, but not a player known only by the connection', () => {
    const list = hide(hide([], 'p_abc', 'Bo'), keyOf(7, ''), 'Di');
    expect(isHidden(list, '#7')).toBe(true);
    expect(fromSaved(toSaved(list))).toEqual([{ key: 'p_abc', name: 'Bo' }]);
});

it('takes whatever is in storage', () => {
    for (const s of [null, '', '{', '{}', '"x"', '[1,null,{"key":3},{"key":"","name":""},{"key":"#3","name":"x"}]']) expect(fromSaved(s)).toEqual([]);
    const many = JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ key: `p_${i}`, name: 'x' })));
    expect(fromSaved(many)).toHaveLength(MAX_HIDDEN);
    expect(fromSaved(many).at(-1)!.key).toBe('p_299');
});
