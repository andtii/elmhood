// Which seat a player can sit down on, and where they stand when they get up (pure, tested).
import type { NamedSeat, Seat } from './types.ts';

/** From this far (m) from a seat's front edge one can sit on it. */
export const REACH = 1.15;
/** The seat's front edge is this far in front of where the sitter's middle is (m). */
const FRONT = 0.25;
/** Feet within this (m) of a seat's floor are on its floor. */
const SAME_FLOOR = 0.6;

const fwd = (s: Seat): [number, number] => [-Math.sin(s.yaw), -Math.cos(s.yaw)];

/** The nearest seat one standing at (x, y, z) can sit on: on the same floor, within reach of its
 *  front edge, not taken. Null when there is none. */
export function seatNear<S extends NamedSeat>(seats: readonly S[], x: number, y: number, z: number, taken: (key: string) => boolean): S | null {
    let best: S | null = null, bd = REACH;
    for (const s of seats) {
        if (Math.abs(y - s.y) > SAME_FLOOR) continue;
        const [fx, fz] = fwd(s), d = Math.hypot(x - (s.x + fx * FRONT), z - (s.z + fz * FRONT));
        if (d >= bd || taken(s.key)) continue;
        best = s; bd = d;
    }
    return best;
}

/** The places one getting up from `s` may stand on, best first: in front of it, then beside it either
 *  way, then behind it (a stool in the room's middle). */
export function upSpots(s: Seat): [number, number][] {
    const [fx, fz] = fwd(s), rx = -fz, rz = fx;     // right of the sitter
    const at = (a: number, r: number): [number, number] => [s.x + fx * a + rx * r, s.z + fz * a + rz * r];
    return [at(0.65, 0), at(0.9, 0), at(0.1, 0.7), at(0.1, -0.7), at(0.55, 0.6), at(0.55, -0.6), at(-0.7, 0)];
}

/** Where one getting up from `s` stands: the first of its places that is `clear` (no wall, table or
 *  person there, on the seat's floor), else where they sat down from. */
export function upSpot(s: Seat, clear: (x: number, z: number) => boolean, from: [number, number]): [number, number] {
    for (const p of upSpots(s)) if (clear(p[0], p[1])) return p;
    return from;
}

/** Where the sitter's feet are (the figure's sit pose puts its seat SIT_TOP above them). */
export const sitFeet = (s: Seat, sitTop: number) => s.y + s.h - sitTop;
