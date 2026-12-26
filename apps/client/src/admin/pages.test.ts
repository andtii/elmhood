import { describe, expect, it } from 'vitest';
import { cardOf, pageOf, PAGES, sectionsFor, type Page } from './pages.ts';

const all = Object.keys(PAGES) as Page[];

describe('the pages of the admin page', () => {
    it('has every page once in the menu, each with an address of its own', () => {
        expect(sectionsFor(true).flatMap((s) => s.pages).sort()).toEqual([...all].sort());
        expect(new Set(all.map((p) => PAGES[p].hash)).size).toBe(all.length);
        for (const p of all) expect(pageOf(PAGES[p].hash, true)).toBe(p);
    });
    it('keeps the admins\' pages from a moderator', () => {
        expect(sectionsFor(false).map((s) => [s.id, s.pages.length])).toEqual([['home', 1], ['players', 3], ['order', 3], ['server', 1], ['town', 1]]);
        for (const h of ['#dev', '#dev/12', '#logg', '#personal', '#belastningstest', '#halsning']) expect(pageOf(h, false)).toBe('home');
        expect(pageOf('#lyssningar', false)).toBe('plays');
    });
    it('opens the board, and a card on it, from a mail\'s link', () => {
        expect(pageOf('#dev/12', true)).toBe('dev');
        expect(cardOf('#dev/12')).toBe(12);
        for (const h of ['#dev', '#dev/x', '#dev/0', '#epics', '']) expect(cardOf(h)).toBe(0);
        expect(pageOf('', true)).toBe('home');
        expect(pageOf('#nothing', true)).toBe('home');
    });
});
