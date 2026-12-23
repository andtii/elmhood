// The free feeds of real aircraft the game server may ask (server/src/planes.velt), what each allows us, and how often to ask so
// that a day's share lasts the day. The first one that is on, has some of its share left and hasn't told us to wait is asked.
//
// Pure, compiled by the Velt server too: plain numbers and strings only.
import { callsTo, type CallQuota } from './callQuota.ts';
import { toSwedish } from './events.ts';

/** One feed. All of them answer as readsb does, with the aircraft under `ac`. */
export type PlaneFeed = {
    name: string;        // also what its calls are counted under (callQuota.ts)
    /** what to ask, with {lat}, {lon} and {nm} (nautical miles) */
    url: string;
    /** calls in a Swedish day */
    share: number;
    /** its home page: the menu credits it with a link there (its licence, or its terms, say so) */
    home: string;
    /** its data's licence, named after it there; '' none but its own terms */
    licence: string;
    on: boolean;
};

export const PLANE_FEEDS: PlaneFeed[] = [
    // without a key 500 requests in 24 hours, counted from 00:00 UTC: an hour or two of our day lies in their day before, at the pace
    // both feeds' shares give at a day's first hours some 35 calls an hour, so 400 stays within it
    { name: 'adsb.lol', url: 'https://api.adsb.lol/v2/point/{lat}/{lon}/{nm}', share: 400, home: 'https://www.adsb.lol', licence: 'https://opendatacommons.org/licenses/odbl/1-0/', on: true },
    // one request a second at most, no key, for personal, non-commercial use, to be cited with a link to its home page
    // (https://github.com/adsbfi/opendata). Asked when the first refuses, fails or is spent (the owner's yes: 2026-12-23)
    { name: 'adsb.fi', url: 'https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/{nm}', share: 450, home: 'https://adsb.fi', licence: '', on: true },
];

/** At least so long between two reports (ms): with three players or more, with fewer, and with no plane in reach (the feed reaches 74 km,
 *  which takes an airliner five minutes). In between every page moves the planes on by itself. */
export const MANY_MS = 60000, FEW_MS = 120000, NONE_MS = 180000;

/** How many calls of its share a feed has left today. */
export function planeCallsLeft(q: CallQuota, f: PlaneFeed, t: number): number {
    return f.on ? Math.max(0, f.share - callsTo(q, f.name, t)) : 0;
}

/** How long to wait before the next report (ms), with `left` calls left today, `planes` in the last one and `players` looking: what is left
 *  is spread over the rest of the Swedish day. */
export function planeWait(left: number, planes: number, players: number, t: number): number {
    const DAY = 86400000, local = toSwedish(t), rest = DAY - (local - Math.floor(local / DAY) * DAY);
    const least = planes == 0 ? NONE_MS : players < 3 ? FEW_MS : MANY_MS;
    return left <= 0 ? rest : Math.max(least, Math.ceil(rest / left));
}

/** What a feed that refuses us (429) says of how long (ms): `Retry-After`, else `x-ratelimit-reset`, both in seconds; `otherwise` when it says neither. */
export function refusedFor(retryAfter: string, reset: string, otherwise: number): number {
    for (const text of [retryAfter, reset]) {
        const s = parseFloat(text);
        if (s > 0 && s <= 172800) {
            return Math.ceil(s) * 1000;
        }
    }
    return otherwise;
}

/** Without an answer for so long somebody should know (pnpm release --check). */
export const PLANES_LATE_MS = 1800000;
