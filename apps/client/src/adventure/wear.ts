// Who sees whom, and in what: Liatorp Adventures is a world of its own. Those in it see only each
// other (with their level by their name, in their armours), those outside only those outside.
import { advArmour } from '@elmhood/protocol';
import { myCostume } from '../heroes/suit.ts';
import { heroDayAt } from '../heroes/day.ts';
import { serverNow } from '../net/clock.ts';
import { adv, myAdvArmour } from './store.ts';

/** What this player wears for the others: the adventure's armour in it, else the hero day's. */
export const wornCostume = () => (adv.on ? myAdvArmour() : myCostume());

/** Is a player with level `theirs` (0: not in it) in the same world as this one? */
export const sameWorld = (theirs: number | undefined) => adv.on === (theirs ?? 0) > 0;

/** What a player is drawn in: an adventure armour while both are in it, the hero day's armour while it lasts. */
export function remoteDress(costume: string | undefined, theirs: number | undefined): string {
    const c = costume ?? '';
    if (advArmour(c)) return adv.on && (theirs ?? 0) > 0 ? c : '';
    return c === 'rustning' && heroDayAt(serverNow()) ? c : '';
}

/** A player's name tag: with their level while both are in the adventure. */
export const shownName = (name: string, theirs: number | undefined) => (adv.on && (theirs ?? 0) > 0 ? `${name} · Nv ${theirs}` : name);
