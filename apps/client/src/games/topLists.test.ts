import { describe, expect, it } from 'vitest';
import { GAMES } from '../arcade/games/index.ts';
import { ARCADE_GAMES, PAGE_GAMES, SERVER_LISTS } from '../../../../packages/protocol/src/scores.ts';
import { LISTS, rowsOf } from './topLists.ts';

describe('Topplistor', () => {
    it('shows every list the server keeps, the machines by their own names', () => {
        expect(LISTS.map((l) => l.id).sort()).toEqual([...PAGE_GAMES, ...Object.keys(SERVER_LISTS)].sort());
        for (const l of LISTS) if (ARCADE_GAMES.includes(l.id)) expect(l.title).toBe(GAMES[l.id]!.title);
    });
    it('marks me and my friends, and leaves out a blocked name', () => {
        const e = (pid: string, score: number) => ({ pid, name: `n-${pid}`, score, at: 1 });
        const rows = rowsOf([e('a', 12000), e('b', 90), e('c', 80), e('d', 70)], 'b', new Set(['a', 'c']), (p) => p === 'c' || p === 'b');
        expect(rows.map((r) => [r.place, r.name, r.who])).toEqual([[1, 'n-a', 'friend'], [2, 'n-b', 'me'], [3, 'Blockerad spelare', 'blocked'], [4, 'n-d', '']]);
        expect(rows[0]!.score.replace(/\s/g, ' ')).toBe('12 000');
        // before we know who we are nobody is "me", and a game nobody has played has no rows
        expect(rowsOf([e('', 1)], '', new Set(), () => false)[0]!.who).toBe('');
        expect(rowsOf(undefined, 'b', new Set(), () => false)).toEqual([]);
    });
});
