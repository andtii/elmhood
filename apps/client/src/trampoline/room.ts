// Where on a mat one bounces when others are on it already: beside them, never in them (player/beside.ts). Pure, tested.
import { choose, giveWay as gives, rings, room, type Other, type Place } from '../player/beside.ts';

/** One bounces so far off the middle (m), farther out where that is taken; and two stand so far apart. */
export const ASIDE = 0.4, APART = 0.79;

/** The place on it for whoever comes from (x, z), both from its middle: on their own side, else as little round it as leaves
 *  the others room; on a full one where there is most. */
export function roomOn(x: number, z: number, others: readonly Place[]): Place {
    const own = { x, z };
    if (Math.hypot(x, z) <= ASIDE && room(own, others) >= APART) return own;
    return choose(rings(0, 0, Math.atan2(z, x), [ASIDE, 0.7, 0.95]), others, APART)!;
}
/** Where one goes who bounces in somebody that was first; null: one stays. */
export const giveWay = (p: Place, others: readonly Other[]) => gives(p, others, APART, () => roomOn(p.x, p.z, others));
