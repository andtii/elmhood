// A mushroom picker's basket and purse, kept on this device (store.ts): what is in the basket, which
// mushrooms were picked today (each mushroom once a day; tomorrow the forest has new ones), the
// kronor from the stall on Stortorget and what they bought. Pure, tested (basket.test.ts).
import { KINDS, SOLD, priceOn, type Kind } from './season.ts';

export interface Save {
    v: 1;
    /** the town's date the picks are of */
    day: string;
    /** the mushrooms picked that day (patches.ts ids) */
    picked: string[];
    basket: Partial<Record<Kind, number>>;
    coins: number;
    /** all the kronor ever got at the stall */
    earned: number;
    /** a bigger basket, the mushroom book */
    korg: boolean;
    bok: boolean;
}

export const BASKET = 30, BIG_BASKET = 60;
/** What the stall sells: the bigger basket, and the mushroom book (shows where mushrooms are, near by). */
export const GOODS = {
    korg: { name: 'Större korg', what: `Rymmer ${BIG_BASKET} svampar i stället för ${BASKET}.`, price: 120 },
    bok: { name: 'Svampboken', what: 'Lär dig se svampen: en liten glimt visar var de står, på nära håll.', price: 80 },
} as const;
export type Good = keyof typeof GOODS;

export const fresh = (): Save => ({ v: 1, day: '', picked: [], basket: {}, coins: 0, earned: 0, korg: false, bok: false });

export function readSave(raw: unknown): Save {
    if (!raw || typeof raw !== 'object') return fresh();
    const r = raw as Partial<Save>;
    if (r.v !== 1) return fresh();
    const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
    const basket: Partial<Record<Kind, number>> = {};
    for (const k of SOLD) { const n = num(r.basket?.[k]); if (n) basket[k] = n; }
    return {
        v: 1, day: typeof r.day === 'string' ? r.day : '',
        picked: Array.isArray(r.picked) ? r.picked.filter((p): p is string => typeof p === 'string').slice(-2000) : [],
        basket, coins: num(r.coins), earned: num(r.earned), korg: r.korg === true, bok: r.bok === true,
    };
}

export const capacity = (s: Save) => (s.korg ? BIG_BASKET : BASKET);
export const inBasket = (s: Save) => SOLD.reduce((n, k) => n + (s.basket[k] ?? 0), 0);

/** The save as of `day`: a new day forgets yesterday's picks (the basket keeps what is in it). */
export const onDay = (s: Save, day: string): Save => (s.day === day ? s : { ...s, day, picked: [] });

/** Has mushroom `id` been picked on `day`? */
export const wasPicked = (s: Save, day: string, id: string) => s.day === day && s.picked.includes(id);

export type Picked = { ok: true; save: Save } | { ok: false; why: 'giftig' | 'full' | 'plockad' };

/** Picks mushroom `id` of `kind` on `day`, into the basket. A poisonous one is left standing. */
export function pick(save: Save, day: string, id: string, kind: Kind): Picked {
    const s = onDay(save, day);
    if (s.picked.includes(id)) return { ok: false, why: 'plockad' };
    if (!KINDS[kind].price) return { ok: false, why: 'giftig' };
    if (inBasket(s) >= capacity(s)) return { ok: false, why: 'full' };
    return { ok: true, save: { ...s, picked: [...s.picked, id], basket: { ...s.basket, [kind]: (s.basket[kind] ?? 0) + 1 } } };
}

/** What the basket is worth at the stall on `date`, kind by kind. */
export function offer(s: Save, date: string): { kind: Kind; n: number; each: number; sum: number }[] {
    return SOLD.filter((k) => (s.basket[k] ?? 0) > 0).map((k) => {
        const n = s.basket[k]!, each = priceOn(k, date);
        return { kind: k, n, each, sum: n * each };
    });
}

/** Sells all that is in the basket at today's prices. */
export function sellAll(s: Save, date: string): { save: Save; got: number; count: number } {
    const o = offer(s, date);
    const got = o.reduce((a, r) => a + r.sum, 0), count = o.reduce((a, r) => a + r.n, 0);
    return { save: { ...s, basket: {}, coins: s.coins + got, earned: s.earned + got }, got, count };
}

/** Buys one of the stall's goods. */
export function buy(s: Save, g: Good): { ok: true; save: Save } | { ok: false; why: string } {
    if (s[g]) return { ok: false, why: 'Den har du redan.' };
    const price = GOODS[g].price;
    if (s.coins < price) return { ok: false, why: `Du behöver ${price - s.coins} kr till.` };
    return { ok: true, save: { ...s, coins: s.coins - price, [g]: true } };
}
