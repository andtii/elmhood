// What is in a railway car, as plain data: where its floor is, what one can't walk through, and its
// seats, each with a number (its place in the list). The models are drawn from it (inside/draw.ts),
// and whoever walks about or sits down in a train goes by it. Pure; nothing here knows three.js.
// Car frame, as for the outside: x forward, y up from the top of the rail, z to the right.
import type { Door, Win } from '../cars/shapes.ts';

/** Which way a seat looks: along +x, along -x, or across the car, towards +z or -z. */
export type Facing = 'fwd' | 'back' | 'right' | 'left';
export type Seat = {
    /** the middle of who sits there, and the floor under their feet */
    x: number; z: number; y: number;
    face: Facing;
    /** a seat that folds up when nobody sits in it */
    folds?: boolean;
};
/** Something solid: a table, a screen, a wall, a toilet (`room`), a rack for bags on the floor, up to y1. */
export type Box = { what: 'table' | 'screen' | 'wall' | 'room' | 'rack'; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number };
/** A stretch of the floor and its height; the next one begins where it ends. A podium is beside the aisle only. */
export type Floor = { x0: number; x1: number; y: number; z0?: number; z1?: number };

export type Inside = {
    /** half the width between the walls, and the ceiling's height over the rail */
    half: number; ceil: number;
    /** where one can be, from the rear end to the cab's wall or the front end */
    x0: number; x1: number;
    /** half the width of the way into the next car; which ends have one */
    gangway: number; ends: { front: boolean; rear: boolean };
    floors: Floor[];
    doors: Door[]; wins: Win[];
    seats: Seat[];
    boxes: Box[];
};

/** How wide a seat is, how deep from its back to its edge, and how high over the floor one sits. */
export const SEAT = { w: 0.46, deep: 0.62, high: 0.44 };
/** How much higher than standing on the floor a figure is that sits (m): its legs on the cushion, its body a little down in it. */
export const LIFT = 0.14;
/** From the middle of who sits there back to the seat's back. */
export const BEHIND = 0.26;

/** Two and two seats in a row at x, beside the aisle; `sides`: 1 the right pair only, -1 the left. */
export function row(x: number, face: 'fwd' | 'back', z: [number, number], y: number, sides: (1 | -1)[] = [1, -1]): Seat[] {
    return sides.flatMap((s) => z.map((q): Seat => ({ x, z: s * q, y, face })));
}

/** The floor's height at a place in the car (a podium's where there is one). */
export function floorAt(p: Inside, x: number, z: number): number {
    let y = p.floors[0]!.y;
    for (const f of p.floors) if (x >= f.x0 - 1e-6 && x <= f.x1 + 1e-6 && z >= (f.z0 ?? -9) && z <= (f.z1 ?? 9)) y = f.z0 === undefined ? f.y : Math.max(y, f.y);
    return y;
}

/** Looking along that way: the yaw of a figure in the car (0 looks along +x, a quarter turn along +z). */
export const yawOf = (f: Facing) => ({ fwd: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 })[f];

/** The room a seat takes: [x0, x1, z0, z1]. */
export function seatBox(s: Seat): [number, number, number, number] {
    const a = BEHIND + 0.1, f = SEAT.deep - a, w = SEAT.w / 2;
    switch (s.face) {
        case 'fwd': return [s.x - a, s.x + f, s.z - w, s.z + w];
        case 'back': return [s.x - f, s.x + a, s.z - w, s.z + w];
        case 'right': return [s.x - w, s.x + w, s.z - a, s.z + f];
        case 'left': return [s.x - w, s.x + w, s.z - f, s.z + a];
    }
}
