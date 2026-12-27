// Where the outdoor gym is, on the turf before Friskis&Svettis (tile +4_-1): its frame to hang in, a place for each
// of four who train side by side, and where the camera stands. The turf and the frame are drawn by the tile (its
// tile.tsx); the numbers are written here too, and place.test.ts checks them against it. Pure.
import { choose, type Place } from '../player/beside.ts';
import type { StationId } from './game.ts';

/** The south front's frame, as the tile has it: its west corner, the way it runs; the frame to hang in stands at (u, v) in it. */
export const FRONT = { x: 1224.2, z: 115, dx: 39.7, dz: 7.6 }, FRAME = { u: 35.5, v: 3 };
/** The two bars run along the front, so far to each side of the frame's middle (m) and so high over its foot; the turf lies so high over the ground. */
export const BAR_V = 0.6, BAR_Y = 2.46, TURF_Y = 0.06;

const c = FRONT.dx / Math.hypot(FRONT.dx, FRONT.dz), s = FRONT.dz / Math.hypot(FRONT.dx, FRONT.dz);
/** A place on the turf from the frame's middle: `u` along the front (east), `v` out from it (south). */
export const at = (u: number, v: number): Place => {
    const U = FRAME.u + u, V = FRAME.v + v;
    return { x: FRONT.x + U * c - V * s, z: FRONT.z + U * s + V * c };
};
/** Facing out from the front, turned `by` (rad) towards the west. */
export const facingOut = (by = 0) => Math.atan2(s, -c) + by;

/** One's own places: under the bar and out on the turf. Four of each: two at the near bar, two at the far one. */
export type Lane = { bar: Place; floor: Place };
export const LANES: readonly Lane[] = [
    { bar: at(1.2, BAR_V), floor: at(1.35, 2.9) },
    { bar: at(-1.2, BAR_V), floor: at(-1.35, 2.9) },
    { bar: at(1.2, -BAR_V), floor: at(3.9, 2.9) },
    { bar: at(-1.2, -BAR_V), floor: at(-3.9, 2.9) },
];
/** Which lane is free: the first that nobody trains in, else the one with most room. */
export function freeLane(others: readonly Place[]): number {
    const p = choose(LANES.map((l) => l.bar), others, 0.9)!, q = choose(LANES.map((l) => l.floor), others, 0.9)!;
    const free = LANES.findIndex((l) => l.bar === p);
    return LANES[free]!.floor === q ? free : Math.max(0, LANES.findIndex((l) => others.every((o) => Math.min(Math.hypot(o.x - l.bar.x, o.z - l.bar.z), Math.hypot(o.x - l.floor.x, o.z - l.floor.z)) >= 0.9)));
}
export const atBar = (id: StationId) => id === 'racket' || id === 'hang';
export const placeOf = (lane: number, id: StationId): Place => (atBar(id) ? LANES[lane]!.bar : LANES[lane]!.floor);
/** Which way one faces there: out, and aside on the turf, so one sees the whole of the figure when it lies down. */
export const yawOf = (id: StationId) => facingOut(id === 'burpee' ? 0.6 : id === 'planka' ? 0.7 : 0);

/** Where one comes to, and is offered to train: before the frame, facing it, and so near it (m). */
export const DOOR = { ...at(0, 3.6), yaw: facingOut(Math.PI) }, REACH = 5.2;
export const nearGym = (x: number, z: number) => { const m = at(0, 1.6); return Math.hypot(x - m.x, z - m.z) <= REACH; };

/** The camera at a station, from the figure's place: how far out and aside (m), how high it is and looks, and how much width it must have in view (m). */
export const VIEW: Record<StationId, { out: number; side: number; up: number; look: number; wide: number }> = {
    racket: { out: 4.6, side: 1.1, up: 1.7, look: 1.75, wide: 2.6 },
    hang: { out: 4.6, side: -1.1, up: 1.7, look: 1.6, wide: 2.6 },
    planka: { out: 4, side: 0.3, up: 1.9, look: 0.6, wide: 2.4 },
    burpee: { out: 4.8, side: -0.9, up: 1.5, look: 1.0, wide: 2.8 },
};
