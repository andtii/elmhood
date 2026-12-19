import { describe, expect, it } from 'vitest';
import { cannotBuy, earn, emptyWallet, pay, readWallet, walletFrom } from './wallet.ts';

describe('the purse', () => {
    it('gets paid and pays, never below nothing', () => {
        const w = earn(emptyWallet(), 155);
        expect(w).toEqual({ v: 1, kr: 155, earned: 155 });
        const p = pay(w, 80);
        expect(p.ok && p.wallet).toEqual({ v: 1, kr: 75, earned: 155 });
        expect(p.ok && pay(p.wallet, 120)).toEqual({ ok: false, why: 'Du behöver 45 kr till.' });
    });
    it('checks a purchase the same way in every shop', () => {
        expect(cannotBuy(100, 80)).toBe('');
        expect(cannotBuy(10, 60)).toBe('Du behöver 50 kr till.');
        expect(cannotBuy(500, 60, true)).toBe('Den har du redan.');
        expect(cannotBuy(500, 20, true, 'Du har redan en gurkmacka.')).toBe('Du har redan en gurkmacka.');
    });
    it('reads a wallet back, and moves the kronor of the old saves in', () => {
        expect(readWallet({ v: 1, kr: 12.7, earned: -3 })).toEqual({ v: 1, kr: 12, earned: 0 });
        expect(readWallet('x')).toEqual(emptyWallet());
        expect(walletFrom({ v: 1, xp: 300, coins: 40 }, { v: 1, coins: 75, earned: 155 })).toEqual({ v: 1, kr: 115, earned: 195 });
        expect(walletFrom(null, null)).toEqual(emptyWallet());
    });
});
