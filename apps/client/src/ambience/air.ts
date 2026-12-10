// The moment as the soundscape needs it: the season, the sun and the weather (pure, tested),
// read from the shared environment (sky/environment.ts).
import type { Environment } from '../sky/environment.ts';

export type Air = {
    /** Swedish hour of day, 0..24 */
    hour: number;
    /** day of the year, 1..366 */
    doy: number;
    /** the sun's height over the horizon, degrees, and whether it is on its way up */
    sun: number;
    rising: boolean;
    /** wind (m/s), rain and falling snow (0..1), snow on the ground (0..1), temperature (°C) */
    wind: number;
    rain: number;
    snowfall: number;
    snow: number;
    temp: number;
    /** how wet the ground is, 0..1 */
    wet: number;
};

export const newAir = (): Air => ({ hour: 12, doy: 1, sun: 0, rising: false, wind: 3, rain: 0, snowfall: 0, snow: 0, temp: 12, wet: 0 });

export const clamp01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);
/** 0 at `a`, 1 at `b` (either way round), smooth in between. */
export function ramp(v: number, a: number, b: number) {
    const u = clamp01((v - a) / (b - a));
    return u * u * (3 - 2 * u);
}

/** The day of the year of a date like 2026-06-21. */
export function dayOfYear(date: string): number {
    const t = Date.parse(`${date}T00:00:00Z`);
    return Number.isFinite(t) ? 1 + Math.round((t - Date.UTC(Number(date.slice(0, 4)), 0, 1)) / 86_400_000) : 1;
}

/** The air of a moment, written into `out`. */
export function airOf(e: Environment, out: Air): Air {
    out.hour = e.hour;
    out.doy = dayOfYear(e.date);
    out.sun = e.sunElevation;
    out.rising = e.hour < 12.5; // the sun is highest at 12:05 (winter) or 13:05 (summer time)
    out.wind = e.wind;
    out.rain = e.rain;
    out.snowfall = e.snowfall;
    out.snow = e.snowCover;
    out.temp = e.airTemperature;
    out.wet = e.wetness;
    return out;
}
