// Liatorp Adventures' armours and ICA's shelf: pure, tested. Armours are only for looking good:
// some come with a level, the others are bought with the coins from quests.
import { levelOf, type Save } from './progress.ts';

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
    { id: 'lia-midsommar', name: 'Midsommarrustning', price: 200, from: 7 },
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

export type Buy = { ok: true; save: Save } | { ok: false; why: string };

/** Buys an armour, or the cucumber sandwich (`id` 'macka'). */
export function buy(save: Save, id: string): Buy {
    if (id === 'macka') {
        if (save.snack) return { ok: false, why: 'Du har redan en gurkmacka.' };
        if (save.coins < SNACK.price) return { ok: false, why: 'Du har inte råd än.' };
        return { ok: true, save: { ...save, coins: save.coins - SNACK.price, snack: true } };
    }
    const a = armourById(id);
    if (!a?.price) return { ok: false, why: 'Det säljs inte här.' };
    if (ownedArmours(save).includes(a)) return { ok: false, why: 'Den har du redan.' };
    if (levelOf(save.xp).level < (a.from ?? 1)) return { ok: false, why: `Den kräver nivå ${a.from}.` };
    if (save.coins < a.price) return { ok: false, why: 'Du har inte råd än.' };
    return { ok: true, save: { ...save, coins: save.coins - a.price, owned: [...save.owned, a.id], wear: a.id } };
}
