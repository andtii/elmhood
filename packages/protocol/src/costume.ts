// Costumes a player may wear over their figure (EntityState.costume): the hero day's armour, and the
// armours of Liatorp Adventures (apps/client/src/adventure/). The clients draw them
// (apps/client/src/kuller/costume.ts), the server passes on only these names.
// Velt reads this file: plain TypeScript, no regular expressions, no module-level arrays (the
// server calls it under a lock).

/** One of Liatorp Adventures' armours ('lia-…'). */
export function advArmour(s: string): boolean {
    return s == 'lia-vandrare' || s == 'lia-lader' || s == 'lia-jarn' || s == 'lia-guld'
        || s == 'lia-lingon' || s == 'lia-blabar' || s == 'lia-mossa' || s == 'lia-midsommar';
}

/** The costume as the others may see it: one the clients know, or '' for none. */
export function playerCostume(c: string | undefined): string {
    const s = c ?? '';
    return s == 'rustning' || advArmour(s) ? s : '';
}
