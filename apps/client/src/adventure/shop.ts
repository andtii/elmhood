// Liatorp Adventures' armours and ICA's shelf: pure, tested. Armours are only for looking good:
// some come with a level, the others are bought with the kronor from quests (the purse, wallet/).
import { levelOf, type Save } from './progress.ts';
import { cannotBuy } from '../wallet/wallet.ts';

export interface Armour {
    /** the costume's id (kuller/costume.ts, packages/protocol/src/costume.ts) */
    id: string;
    name: string;
    /** given at this level */
    level?: number;
    /** sold at ICA for this many coins, from `from` */
    price?: number;
    from?: number;
}

export const ARMOURS: Armour[] = [
    { id: 'lia-vandrare', name: 'Vandrardräkt', level: 2 },
    { id: 'lia-lader', name: 'Läderrustning', level: 4 },
    { id: 'lia-jarn', name: 'Järnrustning', level: 6 },
    { id: 'lia-guld', name: 'Guldrustning', level: 9 },
    { id: 'lia-lingon', name: 'Lingonrustning', price: 60, from: 3 },
    { id: 'lia-blabar', name: 'Blåbärsrustning', price: 90, from: 4 },
    { id: 'lia-mossa', name: 'Mossrustning', price: 120, from: 5 },
    { id: 'lia-blomster', name: 'Blomsterkrans', price: 200, from: 7 },
];

export const armourById = (id: string) => ARMOURS.find((a) => a.id === id);

/** The armours this player has: those their level gives and those they bought. */
export function ownedArmours(save: Save): Armour[] {
    const level = levelOf(save.xp).level;
    return ARMOURS.filter((a) => (a.level != null && level >= a.level) || save.owned.includes(a.id));
}

/** The armours a level gives that the one before didn't, for the note at a level up. */
export const armoursAt = (level: number) => ARMOURS.filter((a) => a.level === level);

/** What is worn: the chosen armour if the player has it, else none. */
export const worn = (save: Save) => (ownedArmours(save).some((a) => a.id === save.wear) ? save.wear : '');

export const SNACK = { name: 'Gurkmacka', price: 20, what: 'Dubbel XP på nästa uppdrag du lämnar in.' };

/** A purchase allowed: the save with it, and the price to pay from the purse. */
export type Buy = { ok: true; save: Save; price: number } | { ok: false; why: string };

/** Buys an armour, or the cucumber sandwich (`id` 'macka'), with `kr` kronor in the purse. */
export function buy(save: Save, id: string, kr: number): Buy {
    if (id === 'macka') {
        const why = cannotBuy(kr, SNACK.price, save.snack, 'Du har redan en gurkmacka.');
        return why ? { ok: false, why } : { ok: true, save: { ...save, snack: true }, price: SNACK.price };
    }
    const a = armourById(id);
    if (!a?.price) return { ok: false, why: 'Det säljs inte här.' };
    const has = ownedArmours(save).includes(a);
    if (!has && levelOf(save.xp).level < (a.from ?? 1)) return { ok: false, why: `Den kräver nivå ${a.from}.` };
    const why = cannotBuy(kr, a.price, has);
    return why ? { ok: false, why } : { ok: true, save: { ...save, owned: [...save.owned, a.id], wear: a.id }, price: a.price };
}
