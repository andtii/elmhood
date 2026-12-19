import { describe, expect, it } from 'vitest';
import { BASKET, BIG_BASKET, buy, capacity, fresh, inBasket, offer, pick, readSave, sellAll, wasPicked, type Save } from './basket.ts';
import { priceOn } from './season.ts';

const D = '2026-09-10';

describe('mushrooms: the basket and the stall', () => {
    it('picks each mushroom once a day, and leaves the poisonous ones', () => {
        let s = fresh();
        const a = pick(s, D, 't:0:0', 'kantarell');
        expect(a.ok).toBe(true);
        s = a.ok ? a.save : s;
        expect(pick(s, D, 't:0:0', 'kantarell')).toEqual({ ok: false, why: 'plockad' });
        expect(pick(s, D, 't:0:1', 'flugsvamp')).toEqual({ ok: false, why: 'giftig' });
        expect(wasPicked(s, D, 't:0:0')).toBe(true);
        expect(wasPicked(s, '2026-09-11', 't:0:0')).toBe(false);
        const next = pick(s, '2026-09-11', 't:0:0', 'kantarell');       // tomorrow it is a new one
        expect(next.ok && next.save.picked).toEqual(['t:0:0']);
        expect(next.ok && next.save.basket.kantarell).toBe(2);           // the basket keeps yesterday's
    });
    it('fills up, and a bigger basket holds more', () => {
        let s = fresh();
        for (let i = 0; i < BASKET; i++) { const r = pick(s, D, `t:${i}`, 'trattkantarell'); if (r.ok) s = r.save; }
        expect(inBasket(s)).toBe(BASKET);
        expect(pick(s, D, 't:x', 'kantarell')).toEqual({ ok: false, why: 'full' });
        expect(capacity({ ...s, korg: true })).toBe(BIG_BASKET);
    });
    it('sells it all at today\'s prices, and buys the goods once', () => {
        let s: Save = { ...fresh(), basket: { kantarell: 5, karljohan: 2 } };
        expect(offer(s, D).map((r) => r.kind)).toEqual(['kantarell', 'karljohan']);
        const sold = sellAll(s, D);
        expect(sold.got).toBe(5 * priceOn('kantarell', D) + 2 * priceOn('karljohan', D));
        expect([sold.count, inBasket(sold.save), sold.save.coins, sold.save.earned]).toEqual([7, 0, sold.got, sold.got]);
        s = { ...fresh(), coins: 100 };
        expect(buy(s, 'korg')).toEqual({ ok: false, why: 'Du behöver 20 kr till.' });
        const b = buy(s, 'bok');
        expect(b.ok && [b.save.bok, b.save.coins]).toEqual([true, 20]);
        expect(b.ok && buy(b.save, 'bok')).toEqual({ ok: false, why: 'Den har du redan.' });
    });
    it('reads a save back, and anything else as a fresh one', () => {
        expect(readSave(null)).toEqual(fresh());
        expect(readSave({ v: 1, day: D, picked: ['a', 3], basket: { kantarell: 2.5, flugsvamp: 3 }, coins: -4, earned: 9, korg: 1, bok: true }))
            .toEqual({ v: 1, day: D, picked: ['a'], basket: { kantarell: 2 }, coins: 0, earned: 9, korg: false, bok: true });
    });
});
