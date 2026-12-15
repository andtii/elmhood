// The level crossings' closings as this client works them out from the trains it knows (trains/timetable.ts) and
// the shared clock: the same rule as the server's, whose cars stop there (packages/protocol/src/crossings.ts).
import { closingsOf, type Closing, type Crossing, type CrossingFile } from '@elmhood/protocol';
import { timetable } from '../trains/timetable.ts';
import { REMEMBER } from '../buses/waits.ts';
import file from '../../../../town/crossings.json';

const town = file as unknown as CrossingFile;
export const CROSSINGS: readonly Crossing[] = town.crossings;
/** `?crossings=off`: none; `?crossings=down`: their barriers are down all the time, to look at (the server's cars know nothing of it). */
const dev = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('crossings');
export const CROSSINGS_OFF = dev === 'off';
const DOWN: readonly Closing[] | null = dev === 'down' ? town.crossings.map((c) => ({ id: c.id, warn: 0, down: 0, from: 0, to: 4e12, up: 4e12 })) : null;

let list: Closing[] = [], version = -1, at = -1e15;
/** The closings from a while before `now` on (server ms; a bus that has waited is late for a while); worked out again when the trains have changed, and now and then. */
export function closings(now: number): readonly Closing[] {
    if (DOWN) return DOWN;
    if (timetable.version !== version || Math.abs(now - at) > 60_000) {
        version = timetable.version; at = now;
        list = closingsOf(town, timetable.trains, timetable.others, timetable.freight, now - REMEMBER);
    }
    return list;
}

/** The crossing nearest (x, z) within `reach` m, or null. */
export function crossingNear(x: number, z: number, reach: number): { crossing: Crossing; d: number } | null {
    let best: { crossing: Crossing; d: number } | null = null;
    for (const crossing of CROSSINGS) {
        const d = Math.hypot(crossing.x - x, crossing.z - z);
        if (d < (best?.d ?? reach)) best = { crossing, d };
    }
    return best;
}
