// The refuse truck's way through a town on a weekday (town/refuse/<town>-<0..4>.json, Monday first, written by
// `pnpm refuse`), and the same as a timetable of one bus, which is all it is to what draws it and drives round it
// (packages/buses). How big it is, too: its way was found for a truck of that size. The server and the client read it.
import type { BusTimetable } from './buses.ts';
import { dayOff } from './dayOff.ts';
import { toSwedish } from './events.ts';

/** m: its length and width */
export const TRUCK = 9, TRUCK_WIDTH = 2.5;

/** Between these hours there may be a truck: it drives from seven, or eleven, to one at the latest (tools/scripts/refuseWay.ts). */
const FROM_MIN = 6 * 60 + 54, TO_MIN = 14 * 60 + 45;

/** The weekday whose way it drives at epoch ms `t` (up to `until`, minutes after midnight), Monday 0, or -1: no truck then, nor on any day off (dayOff.ts), when no bins are out. */
export function refuseDay(t: number, until: number = TO_MIN): number {
    const local = Math.floor(toSwedish(t) / 60000), day = Math.floor(local / 1440), min = local - day * 1440;
    return min >= FROM_MIN && min < until && !dayOff(day) ? (day + 3) % 7 : -1;
}

/** For each home it stands so long (s): its bin is fetched, tipped and put back. */
export const REFUSE_EACH = 6;

export type RefuseWay = {
    /** the way of its middle, x and z in cm: the first point, then the steps from each to the next */
    pts: number[];
    /** the points where it folds, by their number: tail first from the first to the second, from the third to the fourth, ... */
    back: number[];
    /** its stops, the end last, three numbers each: when it comes and when it goes (s after midnight), how far along it is (m) */
    stops: number[];
    /** when it sets off (s after midnight) and how far along it is then (m) */
    from: number; at: number;
    /** the homes whose bins it empties (their buildings' ids), in turn, and by which of its stops each is (the first one 0) */
    homes: string[]; by: number[];
};

/** The timetable of `way` on the day `date` ("YYYYMMDD"). It has one stop in its list, which stands for all: nobody waits for it. */
export function refuseTimetable(way: RefuseWay, town: string, date: string): BusTimetable {
    const pts: number[] = [], c: number[] = [-1, way.from, way.from, way.at], last = way.stops.length - 3;
    let x = 0, z = 0, s = 0;
    const back: number[] = [];
    for (let i = 0; i + 1 < way.pts.length; i += 2) {
        const dx = way.pts[i], dz = way.pts[i + 1];
        x += dx; z += dz;
        if (i > 0) s += Math.hypot(x / 100 - pts[i - 2], z / 100 - pts[i - 1]);      // (as a line is measured)
        if (back.length < way.back.length && way.back[back.length] === i / 2) back.push(s);
        pts.push(x / 100, z / 100);
    }
    for (let i = 0; i <= last; i += 3) c.push(i === last ? -1 : 0, way.stops[i], way.stops[i + 1], way.stops[i + 2]);
    return {
        feed: `refuse-${town}`, built: '', origin: { e: 0, n: 0 }, dates: [date], services: [[0]],
        routes: [{ id: 'refuse', short: '', town: true, len: TRUCK, dwell: 1 }],
        stops: [{ id: 'homes', name: '', code: '', x: 0, z: 0, deps: 0, pole: [] }],
        shapes: [{ pts, back }],
        trips: [{ id: 'refuse', r: 0, svc: 0, head: '', sh: 0, start: way.from, c, hs: [] }],
    };
}
