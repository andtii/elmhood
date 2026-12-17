// What a player has done in Liatorp Adventures, and the arithmetic of levels: pure, tested.
// Kept on this device (store.ts); nothing here is sent but the level (EntityState.adv).
import { ADV_MAX_LEVEL } from '@elmhood/protocol';

/** XP from `level` to the next: 100 at level 1, 50 more for each level after. */
export const xpToNext = (level: number) => 100 + 50 * (level - 1);

/** The level `xp` gives, how far into it, and how much it takes. At the top level `need` is 0. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
    let level = 1, left = Math.max(0, Math.floor(xp));
    while (level < ADV_MAX_LEVEL && left >= xpToNext(level)) { left -= xpToNext(level); level++; }
    return level >= ADV_MAX_LEVEL ? { level, into: 0, need: 0 } : { level, into: left, need: xpToNext(level) };
}

/** One quest as far as the player has got: under way (`got`: the spots or cells done) or handed in. */
export interface QuestRec {
    s: 'active' | 'done';
    got: number[];
    /** when it was taken (ms, the server's clock) */
    at: number;
    /** when it was last handed in */
    doneAt?: number;
    /** how many times it was handed in */
    times?: number;
    /** its snag (twists.ts): the step under way, or as many as it has once put right; none yet when absent */
    tw?: number;
    /** the spots of a `use` step done */
    tg?: number[];
}

export interface Save {
    v: 1;
    xp: number;
    coins: number;
    quests: Record<string, QuestRec>;
    /** armours bought at ICA (shop.ts ids) */
    owned: string[];
    /** the armour worn: an armour id, or '' for none */
    wear: string;
    /** a cucumber sandwich eaten: the next quest handed in gives double XP */
    snack: boolean;
}

export const fresh = (): Save => ({ v: 1, xp: 0, coins: 0, quests: {}, owned: [], wear: '', snack: false });

/** A save read back from the device, or a fresh one when it isn't one. */
export function readSave(raw: unknown): Save {
    if (!raw || typeof raw !== 'object') return fresh();
    const r = raw as Partial<Save>;
    if (r.v !== 1) return fresh();
    const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
    const quests: Record<string, QuestRec> = {};
    for (const [id, q] of Object.entries(r.quests ?? {})) {
        if (!q || (q.s !== 'active' && q.s !== 'done')) continue;
        const ints = (a: unknown) => (Array.isArray(a) ? a.filter((g): g is number => Number.isInteger(g) && g >= 0) : []);
        quests[id] = { s: q.s, got: ints(q.got), at: num(q.at), doneAt: q.doneAt != null ? num(q.doneAt) : undefined, times: q.times != null ? num(q.times) : undefined };
        if (q.s === 'active' && q.tw != null) { quests[id]!.tw = num(q.tw); quests[id]!.tg = ints(q.tg); }
    }
    return {
        v: 1, xp: num(r.xp), coins: num(r.coins), quests,
        owned: Array.isArray(r.owned) ? r.owned.filter((o): o is string => typeof o === 'string') : [],
        wear: typeof r.wear === 'string' ? r.wear : '', snack: r.snack === true,
    };
}

