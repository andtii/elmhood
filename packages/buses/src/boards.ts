// What the boards and displays say of the buses: where one is going, the next departures from a stop. Pure.
import { swedishDay } from '../../protocol/src/civil.ts';
import type { BusTrip } from '../../protocol/src/buses.ts';
import { leadsOn, onSet, prevDate, runKey, SAME_MINUTE, serviceBase, tripsOn, type Live, type Prepared } from './plan.ts';

/** Whether a trip leaves `stop` within SAME_MINUTE of `dep` (its last call, where it only arrives, is no departure). */
function departsAt(t: BusTrip, stop: number, dep: number): boolean {
    for (let k = 0; k < t.c.length - 4; k += 4) if (t.c[k] === stop && Math.abs(t.c[k + 2] - dep) <= SAME_MINUTE) return true;
    return false;
}

/**
 * Where the bus is going, as shown at call k: that call's headsign, but where it only names the town
 * the bus is in ("Älmhult" at "Älmhult station") and it goes on to more stops, the last of those.
 */
export function headAt(p: Prepared, trip: BusTrip, k: number): string {
    const h = trip.hs?.[k] || trip.head;
    const here = trip.c[4 * k] >= 0 ? p.tt.stops[trip.c[4 * k]].name : '';
    if (here && here.toLowerCase().startsWith(h.toLowerCase())) {
        for (let j = trip.c.length / 4 - 1; j > k; j--) {
            const si = trip.c[4 * j];
            if (si >= 0) return p.tt.stops[si].name;
            break;     // it leaves the town: the headsign names a place outside
        }
    }
    return h;
}

/** A departure from a stop, for boards. */
export type Departure = { trip: BusTrip; line: string; head: string; time: number; delay: number; stop: number };

/** The next departures (epoch ms, delays applied) from any of `stops` after time t. */
export function departures(p: Prepared, stops: Set<number>, t: number, live: Live, n: number, horizonMs = 3 * 3600000): Departure[] {
    const out: Departure[] = [];
    const today = swedishDay(t);
    for (const date of [prevDate(today), today]) {
        const di = p.dateIdx.get(date);
        if (di == null) continue;
        const base = serviceBase(date);
        for (const ti of tripsOn(p, di)) {
            const trip = p.tt.trips[ti], c = trip.c, ncall = c.length / 4;
            const key = runKey(ti, date);
            // a twin is on the board once, as the one it follows: its departures that one makes too are left out
            const leads = leadsOn(p, ti, onSet(p, di), date, live.canceled);
            for (let k = 0; k < ncall; k++) {
                if (!stops.has(c[4 * k])) continue;
                if (leads.some((j) => departsAt(p.tt.trips[j], c[4 * k], c[4 * k + 2]))) continue;
                // a terminus in town is an arrival, not a departure
                if (k === ncall - 1) continue;
                const delay = live.delay.get(key) ?? 0;
                const time = base + c[4 * k + 2] * 1000;
                if (time + delay * 1000 < t - 30000 || time > t + horizonMs) continue;
                out.push({ trip, line: p.tt.routes[trip.r].short, head: headAt(p, trip, k), time, delay: live.canceled.has(key) ? NaN : delay, stop: c[4 * k] });
            }
        }
    }
    out.sort((a, b) => a.time + (a.delay || 0) * 1000 - (b.time + (b.delay || 0) * 1000));
    return out.slice(0, n);
}
