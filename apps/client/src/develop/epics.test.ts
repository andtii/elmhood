import { describe, expect, it } from 'vitest';
import type { Card } from '@elmhood/protocol';
import { epicSums } from './epics.ts';

const card = (n: number, o: Partial<Card> = {}): Card => ({ n, title: `#${n}`, type: 'story', typeSet: true, category: 'ovrigt', status: 'backlog', note: false, wish: false, planned: false, claude: false, pulls: [], url: '', at: 0, updated: 0, ...o });

describe('how far the epics have come', () => {
    it('goes by the checklist, else by the issues; those done last', () => {
        const cards = [card(1, { type: 'epic', status: 'done' }), card(3, { type: 'epic' }), card(2, { type: 'epic', checks: { done: 1, total: 4 } }), card(5, { of: 3, status: 'done' }), card(6, { of: 3 }), card(7, { of: 2 })];
        const got = epicSums({ cards, pulls: [{ n: 9, title: '', url: '', draft: false, epic: 2 }] });
        expect(got.map((e) => [e.epic.n, e.done, e.total, e.share, e.said])).toEqual([[2, 1, 4, 0.25, '1 issue, 1 PR'], [3, 1, 2, 0.5, '2 issues'], [1, 0, 0, 0, 'inga issues än']]);
    });
});
