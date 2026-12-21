// The purse on this page, kept on the device (`elmhood:wallet`). The first time, the coins that
// Liatorp Adventures (`elmhood:liatorp`) kept itself before are moved in.
import { signal } from 'sigx';
import { load, loadJson, save } from '../storage.ts';
import { earn, pay, readWallet, walletFrom, type Wallet } from './wallet.ts';

const KEY = 'elmhood:wallet';

function first(): Wallet {
    if (load(KEY) != null) return readWallet(loadJson(KEY));
    const w = walletFrom(loadJson('elmhood:liatorp'));
    save(KEY, JSON.stringify(w));
    return w;
}

export const purse = signal({ w: first() });

function keep(w: Wallet) { purse.w = w; save(KEY, JSON.stringify(w)); }

/** Kronor to spend now. */
export const kronor = () => purse.w.kr;

/** Gets `n` kronor. */
export function getPaid(n: number) { if (n > 0) keep(earn(purse.w, n)); }

/** Pays `price` kronor; false (and nothing paid) when there aren't enough. */
export function spend(price: number): boolean {
    const p = pay(purse.w, price);
    if (p.ok) keep(p.wallet);
    return p.ok;
}
