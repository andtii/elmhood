// One timetable of several: a line's trips, each its whole way through the towns it calls in, laid over a town's cut ones of the
// same id (the pages: apps/client/src/buses/line.ts), and all there are in the kommun in one (the server: server/src/busroad.velt).
// Pure; Velt compiles it. (What is kept of a timetable goes by a name of its own first: `const shape = …; shapes.push(shape)`. Velt 0.6
// frees one read straight out of a field or a list and kept.)
import type { BusRoute, BusShape, BusStop, BusTimetable, BusTrip } from '../../protocol/src/buses.ts';

/** The dates a service of `tt` runs on, as one string. */
function datesOf(tt: BusTimetable, svc: number): string {
    const on: string[] = [];
    for (const d of tt.services[svc]) on.push(tt.dates[d]);
    return on.join(',');
}

/** `base` with trips of `over`: with `replace` those it has too, each in the place of its own; with `add` those it hasn't, after its own.
 *  A stop `base` has keeps its own (its sign); those it hadn't are `away`. What isn't touched is the very same object. */
export function laid(base: BusTimetable, over: BusTimetable, replace: boolean, add: boolean): BusTimetable {
    const mine = new Map<string, number>(), stopIdx = new Map<string, number>(), routeIdx = new Map<string, number>();
    const dateIdx = new Map<string, number>(), svcIdx = new Map<string, number>(), shapeIdx = new Map<number, number>();
    const trips: BusTrip[] = [], stops: BusStop[] = [], routes: BusRoute[] = [], shapes: BusShape[] = [], dates: string[] = [], services: number[][] = [];
    const away: number[] = [], between: number[] = [];
    for (const t of base.trips) { mine.set(t.id, trips.length); trips.push(t); }
    for (const s of base.stops) { stopIdx.set(s.id, stops.length); stops.push(s); }
    for (const r of base.routes) { routeIdx.set(r.id, routes.length); routes.push(r); }
    for (const d of base.dates) { dateIdx.set(d, dates.length); dates.push(d); }
    for (const s of base.services) { svcIdx.set(datesOf(base, services.length), services.length); services.push(s); }
    for (const s of base.shapes) shapes.push(s);
    for (const k of base.away ?? []) away.push(k);
    for (const k of base.between ?? []) between.push(k);
    for (const t of over.trips) {
        const had = mine.get(t.id);
        if (had === undefined ? !add : !replace) continue;
        const c: number[] = [];
        for (let i = 0; i < t.c.length; i++) {
            const v = t.c[i];
            if (i % 4 !== 0 || v < 0) { c.push(v); continue; }
            const s = over.stops[v];
            let k = stopIdx.get(s.id);
            if (k === undefined) { k = stops.length; stops.push(s); stopIdx.set(s.id, k); away.push(k); }
            c.push(k);
        }
        const route = over.routes[t.r];
        let r = routeIdx.get(route.id);
        if (r === undefined) { r = routes.length; routes.push(route); routeIdx.set(route.id, r); }
        // (by the dates it runs on: the two may list theirs differently)
        const on = datesOf(over, t.svc);
        let svc = svcIdx.get(on);
        if (svc === undefined) {
            const days: number[] = [];
            for (const i of over.services[t.svc]) {
                const date = over.dates[i];
                let d = dateIdx.get(date);
                if (d === undefined) { d = dates.length; dates.push(date); dateIdx.set(date, d); }
                days.push(d);
            }
            svc = services.length;
            services.push(days);
            svcIdx.set(on, svc);
        }
        let sh = shapeIdx.get(t.sh);
        if (sh === undefined) { sh = shapes.length; const shape = over.shapes[t.sh]; shapes.push(shape); shapeIdx.set(t.sh, sh); }
        const next: BusTrip = { id: t.id, r, svc, head: t.head, sh, start: t.start, c, hs: t.hs };
        const tp = t.tp;
        if (tp !== undefined) next.tp = tp;
        if (had === undefined) { mine.set(t.id, trips.length); trips.push(next); } else trips[had] = next;
    }
    // the stops between the towns, as numbered here
    const out = new Set<number>(between);
    for (const i of over.between ?? []) {
        const k = stopIdx.get(over.stops[i].id);
        if (k !== undefined && !out.has(k)) { out.add(k); between.push(k); }
    }
    const { feed, built, origin, op } = base;
    const all: BusTimetable = { feed, built, origin, dates, services, routes, stops, shapes, trips, away, between };
    if (op !== undefined) all.op = op;
    return all;
}

/** Every trip in the kommun once: the `lines`' whole ways, and of each town's (`towns`) the trips that are on none of them. */
export function wholeTimetable(lines: BusTimetable[], towns: BusTimetable[]): BusTimetable | null {
    let all: BusTimetable | null = null;
    for (const l of lines) all = all === null ? l : laid(all, l, true, true);
    for (const t of towns) all = all === null ? t : laid(all, t, false, true);
    return all;
}
