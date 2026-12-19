// The player's one purse: the kronor earned in Liatorp Adventures' quests and at the mushroom stall,
// spent at ICA's shelf and at the stall. Getting paid, paying, and the check every shop makes before
// it sells (pure, tested in wallet.test.ts; kept on the device by store.ts).
export interface Wallet {
    v: 1;
    /** kronor to spend */
    kr: number;
    /** kronor earned in all */
    earned: number;
}

export const emptyWallet = (): Wallet => ({ v: 1, kr: 0, earned: 0 });

const whole = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);

/** A wallet read back from the device, or an empty one when it isn't one. */
export function readWallet(raw: unknown): Wallet {
    if (!raw || typeof raw !== 'object' || (raw as Partial<Wallet>).v !== 1) return emptyWallet();
    const r = raw as Partial<Wallet>;
    return { v: 1, kr: whole(r.kr), earned: whole(r.earned) };
}

/** Paid `n` kronor. */
export const earn = (w: Wallet, n: number): Wallet => ({ ...w, kr: w.kr + whole(n), earned: w.earned + whole(n) });

/** Why it can't be bought ('' when it can): had already, or short of kronor. */
export function cannotBuy(kr: number, price: number, has = false, hasText = 'Den har du redan.'): string {
    if (has) return hasText;
    if (kr < price) return `Du behöver ${price - kr} kr till.`;
    return '';
}

/** Pays `price` kronor, if there are enough. */
export function pay(w: Wallet, price: number): { ok: true; wallet: Wallet } | { ok: false; why: string } {
    const why = cannotBuy(w.kr, price);
    return why ? { ok: false, why } : { ok: true, wallet: { ...w, kr: w.kr - price } };
}

/** The first wallet on a device that had kronor before there was one: Liatorp Adventures' coins and
 *  the mushroom basket's kronor, as they were kept in their own saves. */
export function walletFrom(adventure: unknown, svamp: unknown): Wallet {
    const coins = (raw: unknown, k: string) => (raw && typeof raw === 'object' ? whole((raw as Record<string, unknown>)[k]) : 0);
    const kr = coins(adventure, 'coins') + coins(svamp, 'coins');
    return { v: 1, kr, earned: Math.max(kr, coins(svamp, 'earned') + coins(adventure, 'coins')) };
}
