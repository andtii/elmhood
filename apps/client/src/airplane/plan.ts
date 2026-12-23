// The jump plane inside and out (its frame: x to the right, y up from the grass, -z ahead), for its drawing, what is solid of it and its
// riders alike. Made up: no real aeroplane's name, make or registration. Pure.
import { seatNear, type Cabin, type P3 } from '../vehicles/cabin.ts';
import { box } from '../vehicles/deck.ts';

/** The cabin, and half its width outside, its belly and its roof (m). */
export const ROOM: Cabin = { floor: 1.0, ceil: 2.95, wall: 0.95, front: -1.9, rear: 2.5 };
export const OUT = 1.05, BELLY = 0.78, ROOF = 3.1;
/** The sliding door in its left side: its middle, how wide and how high its top is. */
export const DOOR = { z: 1.5, w: 1.4, top: 2.72 };
const D0 = DOOR.z - DOOR.w / 2, D1 = DOOR.z + DOOR.w / 2;
export type PlaneSeat = P3 & { h: number };
/** Seats in rows, all facing ahead, a way between them, and room by the door. */
export const SEATS: readonly PlaneSeat[] = [...[-1.62, -0.82, -0.02].flatMap((z) => [-0.62, 0.62].map((x) => ({ x, z }))), { x: 0.62, z: 0.78 }, { x: 0.62, z: 1.58 }].map((s) => ({ ...s, y: ROOM.floor, h: 0.42 }));
const plan = { seats: SEATS };
export const seatBy = (l: P3, taken: Pick<ReadonlySet<number>, 'has'>) => seatNear(plan, l, taken);
/** Where somebody on seat `i` has their feet, and where they stand up: between the rows. */
export const seatAt = (i: number): P3 => ({ x: SEATS[i]!.x, y: ROOM.floor, z: SEATS[i]!.z + 0.12 });
export const upAt = (i: number): P3 => ({ x: -0.05, y: ROOM.floor, z: SEATS[i]!.z + 0.1 });

const { floor, ceil, wall, front, rear } = ROOM, TOP = ROOF + 0.1;
export const SOLID = {
    floor: box(-OUT, OUT, BELLY, floor, -4.2, 3.4),
    walls: [],
    // (no camera is kept out by them: seen from outside it is the plane one looks at)
    low: [box(-OUT, OUT, ceil, TOP, -2.6, 3.4), box(-OUT, OUT, floor, TOP, -4.2, front), box(-OUT, OUT, floor, TOP, rear, 3.4),
        box(wall, OUT, floor, TOP, front, rear), box(-OUT, -wall, floor, TOP, front, D0), box(-OUT, -wall, floor, TOP, D1, rear)],
    gate: box(-OUT, -wall, floor, TOP, D0, D1),
};
/** In by the door, and out on the grass before it. */
export const ON: P3 = { x: -0.4, y: floor, z: DOOR.z }, OFF: P3 = { x: -OUT - 0.8, y: 0, z: DOOR.z };
export const atGate = (l: P3) => l.x < -wall && l.x > -OUT - 2.6 && Math.abs(l.z - DOOR.z) < 1.6 && l.y < 1.2 && l.y > -0.9;
