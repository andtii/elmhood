import { afterEach, describe, expect, it } from 'vitest';
import { adv } from './store.ts';
import { remoteDress, sameWorld, shownName, wornCostume } from './wear.ts';

describe('Liatorp Adventures: a world of its own', () => {
    afterEach(() => { adv.on = false; });
    it('shows those in it only to those in it', () => {
        expect(sameWorld(0)).toBe(true);
        expect(sameWorld(undefined)).toBe(true);
        expect(sameWorld(3)).toBe(false);
        adv.on = true;
        expect(sameWorld(3)).toBe(true);
        expect(sameWorld(0)).toBe(false);
    });
    it('draws an adventure armour only while both are in it, with the level by the name', () => {
        expect(remoteDress('lia-jarn', 5)).toBe('');
        expect(shownName('Ann', 5)).toBe('Ann');
        adv.on = true;
        expect(remoteDress('lia-jarn', 5)).toBe('lia-jarn');
        expect(remoteDress('lia-jarn', 0)).toBe('');
        expect(remoteDress('kappa', 5)).toBe('');
        expect(shownName('Ann', 5)).toBe('Ann · Nv 5');
    });
    it('wears the chosen armour in it, none without it', () => {
        adv.save = { ...adv.save, xp: 100, wear: 'lia-vandrare' };
        expect(wornCostume()).toBe('');
        adv.on = true;
        expect(wornCostume()).toBe('lia-vandrare');
    });
});
