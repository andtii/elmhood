import { describe, expect, it } from 'vitest';
import type { FolkanShow } from '@elmhood/protocol';
import { boardRows, moreTimes, pickPosters, posterDate } from './pick.ts';

const Z = (s: string) => Date.parse(s);
const show = (title: string, at: string, kind: FolkanShow['kind'] = 'film'): FolkanShow => ({ kind, title, at: Z(at), label: '', url: 'https://folketshusalmhult.se/', id: 0 });
const NOW = Z('2026-12-17T11:00:00Z');
const week = [
    show('Hjärtat mitt', '2026-12-17T18:00:00Z'),
    show('Ugly Christmas Sweater AW', '2026-12-18T16:00:00Z', 'scen'),
    show('Avengers: Doomsday', '2026-12-19T15:00:00Z'),
    show('Asterix', '2026-12-20T14:00:00Z'),
    show('Dune: Part Three', '2026-12-20T18:00:00Z'),
    show('Avengers: Doomsday', '2026-12-21T18:00:00Z'),
    show('Ebenezer', '2026-12-21T18:00:00Z'),
];

describe('Folkets Hus posters', () => {
    it('one poster per title, the stage kept in, in time order', () => {
        const p = pickPosters(week, 3);
        expect(p.map((s) => s.title)).toEqual(['Hjärtat mitt', 'Ugly Christmas Sweater AW', 'Avengers: Doomsday']);
        expect(pickPosters(week, 4).map((s) => s.title)).toContain('Asterix');
        expect(pickPosters([...week.slice(2), week[1]], 2).map((s) => s.kind)).toContain('scen');
        expect(pickPosters([], 4)).toEqual([]);
    });
    it('the other times of a title', () => {
        expect(moreTimes(week, week[2])).toBe('mån 19:00');
        expect(moreTimes(week, week[0])).toBe('');
    });
    it('the board: day words, Swedish time', () => {
        const rows = boardRows(week, NOW, 5);
        expect(rows).toHaveLength(5);
        expect(rows[0]).toMatchObject({ day: 'Idag', time: '19:00', title: 'Hjärtat mitt', kind: 'film' });
        expect(rows[1]).toMatchObject({ day: 'Imorgon', time: '17:00', kind: 'scen' });
        expect(rows[2].day).toBe('Lördag');
        expect(posterDate(week[0].at)).toBe('tor 17 dec');
    });
});
