import { describe, expect, it } from 'vitest';
import { fresh } from './progress.ts';
import { ARMOURS, buy, ownedArmours, worn } from './shop.ts';
import { advArmour, playerCostume } from '@elmhood/protocol';
import { COSTUMES } from '../kuller/costume.ts';

describe('Liatorp Adventures: armours and ICA', () => {
    it('has a costume for every armour, and the server lets each through', () => {
        for (const a of ARMOURS) {
            expect(Object.hasOwn(COSTUMES, a.id), a.id).toBe(true);
            expect(advArmour(a.id) && playerCostume(a.id) === a.id, a.id).toBe(true);
        }
    });
    it('ties no armour, quest or snag to a holiday (the owner\'s rule)', async () => {
        const { QUESTS } = await import('./quests.ts');
        const { TWISTS } = await import('./twists.ts');
        const text = JSON.stringify([ARMOURS, QUESTS, TWISTS]).toLowerCase();
        for (const bad of ['jul', 'tomte', 'nyår', 'midsommar', 'påsk', 'lucia', 'advent', 'valborg', 'halloween', 'födelsedag'])
            expect(text.includes(bad), bad).toBe(false);
    });
    it('gives armours with the levels', () => {
        expect(ownedArmours(fresh())).toEqual([]);
        expect(ownedArmours({ ...fresh(), xp: 100 }).map((a) => a.id)).toEqual(['lia-vandrare']);
        expect(ownedArmours({ ...fresh(), xp: 650 }).map((a) => a.id)).toEqual(['lia-vandrare', 'lia-lader']);
    });
    it('sells for coins, at a level, once', () => {
        const s = { ...fresh(), xp: 250, coins: 70 };        // level 3
        expect(buy(s, 'lia-blabar')).toEqual({ ok: false, why: 'Den kräver nivå 4.' });
        expect(buy({ ...s, coins: 10 }, 'lia-lingon')).toEqual({ ok: false, why: 'Du har inte råd än.' });
        const b = buy(s, 'lia-lingon');
        expect(b.ok && [b.save.coins, b.save.owned, b.save.wear]).toEqual([10, ['lia-lingon'], 'lia-lingon']);
        expect(b.ok && buy(b.save, 'lia-lingon')).toEqual({ ok: false, why: 'Den har du redan.' });
        expect(buy(s, 'lia-guld')).toEqual({ ok: false, why: 'Det säljs inte här.' });
    });
    it('sells one cucumber sandwich at a time', () => {
        const b = buy({ ...fresh(), coins: 30 }, 'macka');
        expect(b.ok && [b.save.coins, b.save.snack]).toEqual([10, true]);
        expect(b.ok && buy(b.save, 'macka')).toEqual({ ok: false, why: 'Du har redan en gurkmacka.' });
    });
    it('wears only what the player has', () => {
        expect(worn({ ...fresh(), wear: 'lia-guld' })).toBe('');
        expect(worn({ ...fresh(), xp: 100, wear: 'lia-vandrare' })).toBe('lia-vandrare');
    });
});
