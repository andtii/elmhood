import { describe, expect, it } from 'vitest';
import type { TownEvent } from '@elmhood/protocol';
import { byDay, clock, dayLabel, groups, isOn, longDate, slides, statusOf, styleOf, timeLabel, topCategories, whenOf } from './format.ts';

const Z = (s: string) => Date.parse(s);
const ev = (title: string, start: string, end: string | null, categories: string[] = [], allDay = false): TownEvent => ({
    id: title, title, start: Z(start), end: end ? Z(end) : Z(start), allDay, place: '', address: '', categories, description: '', url: '', image: '',
});
// Wednesday 9 December 2026, 14:00 in Sweden
const NOW = Z('2026-12-09T13:00:00Z');

describe('events: Swedish dates', () => {
    it('reads the time in Sweden whatever the clock says', () => {
        expect(clock(Z('2026-12-09T18:00:00Z'))).toBe('19:00');
        expect(clock(Z('2027-07-01T18:00:00Z'))).toBe('20:00');          // summer time
        expect(longDate(Z('2026-12-31T23:30:00Z'))).toBe('fredag 1 januari');
    });

    it('names days near and far', () => {
        expect(dayLabel(Z('2026-12-09T20:00:00Z'), NOW)).toBe('Idag');
        expect(dayLabel(Z('2026-12-09T23:30:00Z'), NOW)).toBe('Imorgon');  // 00:30 on Thursday in Sweden
        expect(dayLabel(Z('2026-12-12T09:00:00Z'), NOW)).toBe('Lördag');
        expect(dayLabel(Z('2026-12-19T09:00:00Z'), NOW)).toBe('Lör 19 dec');
    });

    it('labels times, whole days and events past midnight', () => {
        expect(timeLabel(ev('a', '2026-12-09T18:00:00Z', '2026-12-09T20:15:00Z'))).toBe('19:00–21:15');
        expect(timeLabel(ev('b', '2026-12-09T18:00:00Z', null))).toBe('19:00');
        expect(timeLabel(ev('c', '2026-12-09T22:00:00Z', '2026-12-10T01:00:00Z'))).toBe('23:00');
        expect(timeLabel(ev('d', '2026-12-08T23:00:00Z', '2026-12-09T23:00:00Z', [], true))).toBe('Hela dagen');
        expect(isOn(ev('e', '2026-12-09T12:00:00Z', null), NOW)).toBe(true);
        expect(isOn(ev('f', '2026-12-09T15:00:00Z', null), NOW)).toBe(false);
    });

    it('groups today, the rest of the week to Sunday, and later', () => {
        const list = [
            ev('on now', '2026-12-09T12:00:00Z', '2026-12-09T15:00:00Z'),
            ev('tonight', '2026-12-09T18:00:00Z', null),
            ev('sunday', '2026-12-13T15:00:00Z', null),
            ev('monday', '2026-12-14T09:00:00Z', null),
        ];
        expect(list.map((e) => whenOf(e, NOW))).toEqual(['today', 'today', 'week', 'later']);
        expect(groups(list, NOW).map((g) => [g.when, g.events.length])).toEqual([['today', 2], ['week', 1], ['later', 1]]);
        // on a Sunday there is no "rest of the week"
        expect(groups(list.slice(2), Z('2026-12-13T08:00:00Z')).map((g) => g.when)).toEqual(['today', 'later']);
        expect(byDay(list, NOW).map((g) => [g.label, g.events.length])).toEqual([['Idag', 2], ['Söndag', 1], ['Måndag', 1]]);
    });

    it('colours categories, and finds the common ones', () => {
        expect(styleOf(ev('x', '2026-12-09T18:00:00Z', null, ['Filmer'])).key).toBe('film');
        expect(styleOf(ev('x', '2026-12-09T18:00:00Z', null, ['Jul och högtider', 'Musik och konserter'])).key).toBe('jul');
        expect(styleOf(ev('Julkonsert', '2026-12-09T18:00:00Z', null, [])).key).toBe('jul');
        expect(styleOf(ev('x', '2026-12-09T18:00:00Z', null, ['Övrigt'])).key).toBe('ovrigt');
        const l = [ev('a', '2026-12-09T18:00:00Z', null, ['B', 'A']), ev('b', '2026-12-09T18:00:00Z', null, ['B'])];
        expect(topCategories(l)).toEqual(['B', 'A']);
    });

    it('cycles the screen: an overview, then the events one by one', () => {
        const l = Array.from({ length: 6 }, (_, i) => ev(`e${i}`, `2026-12-1${i}T18:00:00Z`, null));
        const s = slides(l, 6);
        expect(s.map((x) => x.kind)).toEqual(['list', 'event', 'event', 'event', 'event', 'list', 'event', 'event']);
        expect(slides([])).toEqual([{ kind: 'none' }]);
        expect(slides(l.slice(0, 1)).map((x) => x.kind)).toEqual(['event']);
    });
});

describe('statusOf', () => {
    it('says plainly when the calendar can\'t be reached, and never calls that an example', () => {
        const from = 'Älmhults kommun';
        expect(statusOf('live', from).line).toBe('Från Älmhults kommuns evenemangskalender');
        for (const s of ['down', 'offline']) {
            const st = statusOf(s, from);
            expect(st.kind).toBe('down');
            expect(st.foot).toBe('Kalendern går inte att nå just nu');
            expect(st.line).toBe('Älmhults kommuns evenemangskalender går inte att nå just nu');
            expect(`${st.line} ${st.foot} ${st.empty} ${st.emptySub}`).not.toMatch(/exempel|påhitt/i);
        }
        expect(statusOf('sample', from).foot).toMatch(/^EXEMPEL/);
        expect(statusOf('loading', from).kind).toBe('loading');
        expect(statusOf('none', from).kind).toBe('loading');
    });
});
