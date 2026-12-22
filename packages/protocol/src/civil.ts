// Dates out of day numbers and moments, by arithmetic alone (the Velt server compiles this too: it
// has no time zone database). When summer time starts and ends is `summerTime` in
// packages/traffic/src/clock.ts, the clock of Älmhult `toSwedish` in events.ts: never write either again.
import { fromSwedish, toSwedish } from './events.ts';

const DAY = 86400000;

/** A civil date: month 1..12. */
export type Civil = { y: number; m: number; d: number };

/** The date of a day number (days since 1970-01-01): `daysFromCivil` the other way round (H. Hinnant's algorithm). */
export function civilOf(days: number): Civil {
    const z = days + 719468;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp < 10 ? mp + 3 : mp - 9;
    return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

/** "YYYYMMDD" of the Swedish date at epoch ms t. */
export function swedishDay(t: number): string {
    const c = civilOf(Math.floor(toSwedish(t) / DAY));
    return `${c.y}${c.m < 10 ? '0' : ''}${c.m}${c.d < 10 ? '0' : ''}${c.d}`;
}

/** When the Swedish week of epoch ms t began: Monday 00:00 in Älmhult (day 0, 1970-01-01, was a Thursday). */
export function swedishWeek(t: number): number {
    const day = Math.floor(toSwedish(t) / DAY);
    return fromSwedish((day - ((day + 3) % 7)) * DAY);
}
