// Liatorp Adventures (apps/client/src/adventure/): a player who has gone into it carries their level
// in their state (EntityState.adv). Those in the adventure see only each other, the others only
// those who are not in it, as if it were a world of its own. The server passes on a level only
// when it is one (a whole number 1..ADV_MAX_LEVEL).
// Velt reads this file: plain TypeScript, no regular expressions, no module-level arrays.

export const ADV_MAX_LEVEL = 20;

/** The level as the others may see it, or 0: not in the adventure. */
export function playerAdv(n: number | undefined): number {
    const v = n ?? 0;
    return v >= 1 && v <= ADV_MAX_LEVEL && Math.floor(v) == v ? v : 0;
}
