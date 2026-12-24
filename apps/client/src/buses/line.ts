// The buses between the towns (town/bus-lines/<name>.json, tools/scripts/busline.ts; laid by packages/buses lay.ts, as on the server): a line's trips that call in
// several towns, each joined into one with its way through all of them and between them. A town's timetable has the
// same trips cut to the town; here each is laid over its cut one (the same trip id), so the bus drives its whole way
// in the town's plan: out of the town, between the towns, into the next one, one plan and one queue at every stop.
// What the town's own timetable doesn't call at stays away (`away`): the ride, the display and the put-off rule go
// by the town's stops only, as before. Until the line's file has come (or when it failed) the town's cut trips run,
// so the boards always have them. A line that goes on out of the kommun (562) drives out past the border and ends
// there, out of sight. Pure.
import type { BusTimetable } from '@elmhood/protocol';
import { laid } from '@elmhood/buses';

/** Each line's file (town/bus-lines/<name>.json) and the towns it joins ('' Älmhult, else their keys): as
 *  tools/scripts/busline.ts LINES (line.test.ts holds them to it). A town's player fetches only its lines. */
export const LINE_TOWNS: Record<string, string[]> = { '123-157': ['', 'dio', 'liatorp', 'eneryda'], '129': ['liatorp', 'virestad', 'eneryda'], '130': ['haradsback', ''], '148': ['', 'pjatteryd'], '149': ['', 'delary', 'goteryd'], '562': [''] };

/** A town's timetable with the line's trips laid over its own of the same id. `away`: the stops it calls at that
 *  aren't the town's (indices into `stops`). */
export type WithLine = BusTimetable & { away: number[] };

export function withLine(town: BusTimetable, line: BusTimetable | null): WithLine {
    const away = town.away ?? [], mine = new Set(town.trips.map((t) => t.id));
    if (!line?.trips.some((t) => mine.has(t.id))) return { ...town, away };
    return { away, ...laid(town, line, true, false) };
}
