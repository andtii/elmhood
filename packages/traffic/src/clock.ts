// Swedish local time from server time, without a time zone database (the Velt server compiles
// this too): CET, UTC+1, with summer time (CEST, UTC+2) from 01:00 UTC on the last Sunday of
// March to 01:00 UTC on the last Sunday of October, the EU rule.

const DAY = 86400000;
const HOUR = 3600000;

/** Days since 1970-01-01 of a civil date (proleptic Gregorian; H. Hinnant's algorithm). */
export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = (m + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** The year of a day number (days since 1970-01-01). */
export function yearOf(days: number): number {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  return yoe + era * 400 + (mp >= 10 ? 1 : 0);
}

/** 0 = Sunday ... 6 = Saturday, of a day number. */
export function weekday(days: number): number {
  return (((days + 4) % 7) + 7) % 7;
}

/** The day number of the last Sunday of a 31-day month. */
function lastSunday(y: number, m: number): number {
  const last = daysFromCivil(y, m, 31);
  return last - weekday(last);
}

/** Summer time (CEST) at this moment (ms since 1970, UTC)? */
export function summerTime(ms: number): boolean {
  const y = yearOf(Math.floor(ms / DAY));
  const start = lastSunday(y, 3) * DAY + HOUR, end = lastSunday(y, 10) * DAY + HOUR;
  return ms >= start && ms < end;
}

export type LocalTime = { h: number; weekend: boolean };

/** Hours since midnight in Sweden (fractional) and whether it is Saturday or Sunday there. */
export function swedishTime(ms: number, out: LocalTime): LocalTime {
  const local = ms + (summerTime(ms) ? 2 : 1) * HOUR;
  const days = Math.floor(local / DAY);
  out.h = (local - days * DAY) / HOUR;
  const wd = weekday(days);
  out.weekend = wd == 0 || wd == 6;
  return out;
}

/**
 * How busy the roads are at local hour h, from 0 to 1: quiet at night, rush hours on weekday
 * mornings (07–09) and afternoons (15:30–17:30), a flatter day at weekends.
 */
export function trafficFactor(h: number, weekend: boolean): number {
  // piecewise linear through (hour, factor) points
  const H: number[] = weekend ? [0, 7, 10, 13, 17, 20, 23, 24] : [0, 5, 6.5, 7.5, 9, 11, 15, 16.5, 17.5, 19, 22, 24];
  const F: number[] = weekend ? [0.1, 0.12, 0.5, 0.6, 0.55, 0.3, 0.12, 0.1] : [0.08, 0.1, 0.5, 1.0, 0.8, 0.6, 0.8, 1.0, 0.85, 0.5, 0.2, 0.08];
  for (let i = 1; i < H.length; i++) {
    if (h <= H[i]) return F[i - 1] + ((F[i] - F[i - 1]) * (h - H[i - 1])) / (H[i] - H[i - 1]);
  }
  return F[F.length - 1];
}
