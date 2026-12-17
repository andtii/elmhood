// Where somebody is in a train: which train, which car, the place in it, and the seat they sit in.
// It comes with their state (`aboard`), beside their place in the world, which is still what the server
// goes by for everything else. The train itself nobody sends: every client knows where it is.
// Whose a seat is the server settles (seats.ts): the first one on it has it.
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).

import { plainName } from './seats.ts';

export type Aboard = {
    /** the train: its call's id (trains.ts) */
    t: string;
    /** which car, from the train's head as it came to Älmhult */
    c: number;
    /** in the car: x forward, y up from the rail, z to its right (m); yaw: 0 looks along x, a quarter turn along z */
    x: number; y: number; z: number; yaw: number;
    /** the seat's number in that car, left out while standing */
    s?: number;
};

export const ABOARD_MAX_ID = 64;
export const ABOARD_MAX_CARS = 32;
export const ABOARD_MAX_SEATS = 160;

function within(v: number, lo: number, hi: number): boolean {
    return v == v && v >= lo && v <= hi;
}

/** Are the numbers possible ones? The server passes nothing else on. */
export function okAboard(a: Aboard): boolean {
    if (!plainName(a.t, ABOARD_MAX_ID)) return false;
    if (!within(a.c, 0, ABOARD_MAX_CARS - 1) || a.c != Math.floor(a.c)) return false;
    if (!within(a.x, -20, 20) || !within(a.y, 0, 6) || !within(a.z, -2, 2) || !within(a.yaw, -100, 100)) return false;
    const s = a.s ?? 0;
    return within(s, 0, ABOARD_MAX_SEATS - 1) && s == Math.floor(s);
}

/** The seat somebody in a train says they sit in, as seats.ts names it; '' for none. */
export function trainSeat(a: Aboard | null): string {
    const s = a == null ? null : a.s ?? null;
    return a == null || s == null ? '' : `train/${a.c}/${s}/${a.t}`;
}

/** Whether two places in a train are the same (both none too). */
export function sameAboard(a: Aboard | null, b: Aboard | null): boolean {
    if (a == null || b == null) return a == null && b == null;
    return a.t == b.t && a.c == b.c && a.x == b.x && a.y == b.y && a.z == b.z && a.yaw == b.yaw && (a.s ?? -1) == (b.s ?? -1);
}
