// The weekdays on which Sweden is off work: its red days, and the three eves that are off in all but name. Only whether
// it is one is told: nothing in the game shows or keeps a holiday. Whole numbers alone, as civil.ts.
import { civilOf } from './civil.ts';

/** Fixed dates, month * 100 + day (6 June; the eves are 24 and 31 December). */
const DATES = [101, 106, 501, 606, 1224, 1225, 1226, 1231];

/** Easter Sunday of year `y`, days after 21 March (Meeus' and Butcher's algorithm). */
export function easterOf(y: number): number {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return h + l - 7 * m + 1;
}

/** Is day `day` (days since 1970-01-01) a Saturday, a Sunday or another day off? */
export function dayOff(day: number): boolean {
    const week = (day + 3) % 7, { y, m, d } = civilOf(day);
    if (week >= 5) return true;
    for (const on of DATES) if (on === m * 100 + d) return true;
    // the Friday between 19 and 25 June
    if (m === 6 && week === 4 && d >= 19 && d <= 25) return true;
    // Good Friday, Easter Monday, Ascension
    for (const k of [-2, 1, 39]) { const e = civilOf(day - k); if ((e.m - 3) * 31 + e.d - 21 === easterOf(e.y)) return true; }
    return false;
}
