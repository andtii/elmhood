// What is on out of doors at fixed times (the balloon's flights, the concert in the park): the Swedish day and
// minute of a moment, and whether the forecast says it is no weather for it. Pure, tested (badWeather.test.ts).
// Settling it once, so that nothing is called off while it is on: calledOff.ts.
import { fromSwedish, toSwedish, type ForecastRow } from '@elmhood/protocol';

const DAY = 86_400_000, MIN = 60_000;

/** The Swedish day of a moment (since 1970) and the minutes into it; and the moment of such a minute. */
export function dayMin(ms: number): { day: number; min: number } { const t = toSwedish(ms), day = Math.floor(t / DAY); return { day, min: (t - day * DAY) / MIN }; }
export const momentOf = (day: number, min: number) => fromSwedish(day * DAY + min * MIN);
/** 0: Monday … 6: Sunday. */
export const weekdayOf = (day: number) => (day + 3) % 7;

export type Limits = {
    /** the hours looked at: from so long before it begins to so long after (min) */
    before: number; after: number;
    /** the wind (m/s) and the rain or snow (mm an hour) from which it isn't on */
    wind: number; wet: number;
    /** fog stops it too */
    fog?: boolean;
};
export type Why = '' | 'för blåsigt' | 'för mycket regn' | 'dimma' | 'åska' | 'för mycket snö';

/** Is it no weather for it, by the forecast's hours round `at` (ms)? What for ('' when it is). */
export function badWeather(rows: readonly ForecastRow[], at: number, o: Limits): Why {
    for (const r of rows) {
        const t = Date.parse(r.time), d = r.data;
        if (!(t > at - o.before * MIN && t < at + o.after * MIN)) continue;
        if (d.symbol_code === 11 || d.symbol_code === 21) return 'åska';
        if (d.wind_speed >= o.wind) return 'för blåsigt';
        const wet = d.precipitation_amount_mean ?? 0;
        if (wet >= o.wet) return (d.precipitation_frozen_part ?? 0) > 50 ? 'för mycket snö' : 'för mycket regn';
        if (o.fog && (d.symbol_code === 7 || (d.visibility_in_air ?? 20) < 1.5)) return 'dimma';
    }
    return '';
}
