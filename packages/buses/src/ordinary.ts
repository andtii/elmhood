// The day ?buses=H shows, and the one the browser check picks its bus from: they must be the same. Pure, tested.
import type { BusTimetable } from '../../protocol/src/buses.ts';

/** The first Tuesday, Wednesday or Thursday of the timetable from `from` (YYYYMMDD, a Swedish day) on which town lines run: not Christmas Eve. */
export function ordinaryDay(tt: Pick<BusTimetable, 'dates' | 'services' | 'routes' | 'trips'>, from: string): string | undefined {
    const town = new Set(tt.trips.filter((t) => tt.routes[t.r]!.town).flatMap((t) => tt.services[t.svc]!));
    return tt.dates.find((d, i) => d >= from && town.has(i) && [2, 3, 4].includes(new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay()));
}
