// Who sits in a bus and who gets on and off it at each stop: the same people inside (interior.ts) as at the stop (townsfolk/busFolk.ts).
// From the bus's run and the timetable alone, so it is known before the bus is there. Pure, tested.
import { hashString, townTime } from '@elmhood/protocol';
import { schedOf, serviceBase, type Prepared } from '@elmhood/buses';
import { whoSits, type OnWay } from '../vehicles/sitters.ts';
import { liveryOf, type Livery } from './livery.ts';
import { REGIONAL, SKANE, TOWN } from './models.ts';
import { seatPlan, type SeatPlan } from './seats.ts';

/** A run's own number, 0..1: who sits in it, and its paint and plate. */
export const seedOf = (key: string): number => (hashString(key) % 1000) / 1000;
/** The seats passengers take: all but the ones that fold. */
export const passengerSeats = (p: SeatPlan): number[] => p.seats.flatMap((st, i) => (st.fold ? [] : [i]));

const SPECS = { town: TOWN, regional: REGIONAL, skane: SKANE };
const seats: Partial<Record<Livery, number[]>> = {};
/** The passengers' seats of the bus that drives a trip. */
function seatsOf(p: Prepared, trip: number): number[] {
    const r = p.tt.routes[p.tt.trips[trip]!.r]!, kind = liveryOf(p.tt.op, r.short, r.town);
    return seats[kind] ??= passengerSeats(seatPlan(SPECS[kind]));
}

/** How full the buses are at this hour of a weekday (0..1); at weekends a third. */
export function busy(ms: number): number {
    const { day, min } = townTime(ms), h = min / 60;
    const f = h < 5.5 || h > 23 ? 0 : h < 6.5 ? 0.5 : h < 8.5 ? 1 : h < 13 ? 0.45 : h < 17.5 ? 0.9 : h < 20 ? 0.45 : 0.25;
    return day > 4 ? f / 3 : f;
}

/** How many of its seats are taken, about, by when the trip begins. */
const fullness = (p: Prepared, trip: number, key: string) => 0.06 + 0.18 * busy(serviceBase(key.slice(key.indexOf('|') + 1)) + schedOf(p, trip).dep[0]! * 1000);
const full = new Map<string, number>();

const way: OnWay = { leg: 0, stay: -1, starts: false, ends: false };
/** Who sits in the bus of a run: [seat, their number]. `leg`: so many of its calls are behind it; `stay`: how far into its stand at the next it is (0..1; -1: it drives). */
export function sitting(p: Prepared, trip: number, key: string, leg: number, stay: number): [number, number][] {
    const { stop } = schedOf(p, trip), last = stop.length - 1;
    way.leg = leg; way.stay = stay;
    let f = full.get(key);
    if (f === undefined) { if (full.size > 500) full.clear(); full.set(key, f = fullness(p, trip, key)); }
    way.full = f;
    // (it comes empty to the first stop of a trip that begins in town, and nobody goes on from the last of one that ends there)
    way.starts = stop[0]! >= 0; way.ends = leg >= last && stop[last]! >= 0;
    return whoSits(seatsOf(p, trip), seedOf(key), way);
}

/** Who gets off at call `k` of a run, and who gets on there and sits down (their numbers), in the order of their seats. */
export function changeAt(p: Prepared, trip: number, key: string, k: number): { off: number[]; on: number[] } {
    const before = sitting(p, trip, key, k, -1), after = sitting(p, trip, key, k, 1), has = (l: [number, number][], [i, who]: [number, number]) => l.some(([j, w]) => j === i && w === who);
    return { off: before.filter((s) => !has(after, s)).map(([, w]) => w), on: after.filter((s) => !has(before, s)).map(([, w]) => w) };
}
