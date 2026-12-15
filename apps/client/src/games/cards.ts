// The cards the game server sends of a game kept turn by turn (disc golf, bangolf, pool,
// shuffleboard): which one a page keeps, the same for all of them. A card has its game and a number
// that grows with every change, so one that comes late is left out. After a new connection
// the server may be a new one too (a deploy): it counts games and cards from the start, so the first
// card is taken whatever its number, and what this page did that it doesn't know of is taken back.

const all: Cards<never>[] = [];

export class Cards<C extends { game: number; v: number }> {
    private anew = false;
    /** The first card on a new connection has been kept: the game takes back what the card doesn't know of. */
    back = (_c: C) => {};

    /** `get`, `put`: where the game's store has its card. */
    constructor(private get: () => C | null, private put: (c: C) => void) { all.push(this as unknown as Cards<never>); }

    welcome() { this.anew = true; }

    /** A card from the server; whether it was kept. */
    on(c: C): boolean {
        const old = this.get();
        if (!this.anew && old && old.game === c.game && old.v >= c.v) return false;
        this.put(c);
        if (this.anew) this.back(c);
        this.anew = false;
        return true;
    }
}

/** A new connection (net.ts). */
export function cardsOnWelcome() { for (const c of all) c.welcome(); }
