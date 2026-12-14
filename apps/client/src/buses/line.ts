// The buses between the towns (town/bus-lines/<name>.json, tools/scripts/busline.ts): a line's trips that call in
// several towns, each joined into one with its way through all of them and between them. A town's timetable has the
// same trips cut to the town; here each is laid over its cut one (the same trip id), so the bus drives its whole way
// in the town's plan: out of the town, between the towns, into the next one, one plan and one queue at every stop.
// What the town's own timetable doesn't call at stays away (`away`): the ride, the display and the put-off rule go
// by the town's stops only, as before. Until the line's file has come (or when it failed) the town's cut trips run,
// so the boards always have them. Pure.
import type { BusTimetable } from '@elmhood/protocol';

/** Each line's file (town/bus-lines/<name>.json) and the towns it joins ('' Älmhult, else their keys): as
 *  tools/scripts/busline.ts LINES (line.test.ts holds them to it). A town's player fetches only its lines. */
export const LINE_TOWNS: Record<string, string[]> = { '123-157': ['', 'dio', 'liatorp'], '539': ['osby', 'lonsboda'], '562': ['lonsboda', ''] };

/** A town's timetable with the line's trips laid over its own of the same id. `away`: the stops it calls at that
 *  aren't the town's (indices into `stops`). */
export type WithLine = BusTimetable & { away: number[] };

export function withLine(town: BusTimetable, line: BusTimetable | null): WithLine {
    const before = (town as Partial<WithLine>).away ?? [];
    if (!line) return { ...town, away: before };
    // a line's trip is the town's of the same id, or (folded from another operator's feed) of one of its `also`
    const mine = new Set(town.trips.map((t) => t.id));
    const over = line.trips.filter((t) => mine.has(t.id) || t.also?.some((a) => mine.has(a)));
    if (!over.length) return { ...town, away: before };
    // the line's stops, routes, services and shapes in the town's lists (a stop the town has keeps its own: its sign)
    const stops = [...town.stops], stopIdx = new Map(town.stops.map((s, i) => [s.id, i]));
    const away: number[] = [];
    const stopOf = (i: number) => {
        if (i < 0) return i;
        const s = line.stops[i]!;
        let k = stopIdx.get(s.id);
        if (k === undefined) { k = stops.length; stops.push(s); stopIdx.set(s.id, k); away.push(k); }
        return k;
    };
    const routes = [...town.routes], routeIdx = new Map(town.routes.map((r, i) => [r.id, i]));
    const routeOf = (i: number) => {
        const r = line.routes[i]!;
        let k = routeIdx.get(r.id);
        if (k === undefined) { k = routes.length; routes.push(r); routeIdx.set(r.id, k); }
        return k;
    };
    // services by the dates they run on (the two files may list their dates differently)
    const dates = [...town.dates], dateIdx = new Map(town.dates.map((d, i) => [d, i]));
    const services = [...town.services], svcIdx = new Map(town.services.map((s, i) => [s.map((d) => town.dates[d]).join(), i]));
    const svcOf = (i: number) => {
        const on = line.services[i]!.map((d) => line.dates[d]!), key = on.join();
        let k = svcIdx.get(key);
        if (k === undefined) {
            k = services.length;
            services.push(on.map((d) => { let j = dateIdx.get(d); if (j === undefined) { j = dates.length; dates.push(d); dateIdx.set(d, j); } return j; }));
            svcIdx.set(key, k);
        }
        return k;
    };
    const shapes = [...town.shapes, ...line.shapes], shape0 = town.shapes.length;
    const byId = new Map(over.flatMap((t) => [t.id, ...(t.also ?? [])].map((id) => [id, t] as const)));
    const trips = town.trips.map((t) => {
        const l = byId.get(t.id);
        if (!l) return t;
        const c = l.c.slice();
        for (let k = 0; k < c.length; k += 4) c[k] = stopOf(c[k]!);
        // the town's own id: its operator's live feed knows the bus by it
        return { ...l, id: t.id, r: routeOf(l.r), svc: svcOf(l.svc), sh: shape0 + l.sh, c };
    });
    // the stops between the towns, as the town's list numbers them
    const between = [...(town.between ?? []), ...(line.between ?? []).flatMap((i) => { const k = stopIdx.get(line.stops[i]!.id); return k === undefined ? [] : [k]; })];
    return { ...town, dates, services, routes, stops, shapes, trips, away: [...before, ...away], between };
}
