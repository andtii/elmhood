// Costumes a player may wear over their figure (EntityState.costume), for a day's event: the
// clients draw them (apps/client/src/kuller/costume.ts), the server passes on only these names.
// Velt reads this file: plain TypeScript, no regular expressions, no module-level arrays (the
// server calls it under a lock).

/** The costume as the others may see it: one the clients know ('rustning'), or '' for none. */
export function playerCostume(c: string | undefined): string {
    const s = c ?? '';
    return s == 'rustning' ? s : '';
}
