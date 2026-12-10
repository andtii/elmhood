// The moment the townsfolk live in. Pure helpers; the component feeds them core:sky's clock.
import { fromSwedish, toSwedish } from '@elmhood/protocol';

const DAY = 86_400_000;
/** With ?time= the town's clock stands still. People still walk: they live through these many ms
 *  from that time, over and over. */
export const LOOP = 20 * 60_000;

/** The moment people are at. `shown`: what the sky shows (ms); `now`: the real server time; `still`: ?time= is set. */
export function folkTime(shown: number, now: number, still: boolean): number {
    return still ? shown + (now % LOOP) : shown;
}

/** The Swedish day number of a moment (days since 1970-01-01). */
export const dayOf = (ms: number) => Math.floor(toSwedish(ms) / DAY);
/** The moment it is `hour` o'clock on Swedish day `day`. */
export const at = (day: number, hour: number) => fromSwedish(day * DAY + hour * 3_600_000);
/** Saturday or Sunday (day 0 was a Thursday). */
export const weekend = (day: number) => (day + 3) % 7 >= 5;
