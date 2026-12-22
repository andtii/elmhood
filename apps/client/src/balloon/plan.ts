// The balloon's basket (its frame: x to the right, y up from the grass, -z ahead), for its drawing, what is solid of it and
// its riders alike. Made up: no real balloon's look or name.
import type { Cabin, P3 } from '../vehicles/cabin.ts';
import { box } from '../vehicles/deck.ts';

/** Half the basket, inside its edge (m); the edge's thickness and height over the floor; the gate in its left side. */
export const HX = 1.55, HZ = 1.15, EDGE = 0.09, RIM = 1.12, GATE = 0.95, FLOOR = 0.16;
export const ROOM: Cabin = { floor: FLOOR, ceil: 2.6, wall: HX, front: -HZ, rear: HZ };
/** The envelope: how wide, and where its mouth and its top are over the grass. */
export const WIDE = 8.6, MOUTH = 4.6, CROWN = 23;
/** How many it has room for. */
export const SEATS = 8;
const X = HX + EDGE, Z = HZ + EDGE, TOP = FLOOR + 2.7;
export const SOLID = {
    floor: box(-X, X, -0.1, FLOOR, -Z, Z), walls: [],
    // higher than it is drawn, so nobody climbs over
    low: [box(HX, X, FLOOR, TOP, -Z, Z), box(-X, X, FLOOR, TOP, -Z, -HZ), box(-X, X, FLOOR, TOP, HZ, Z), box(-X, -HX, FLOOR, TOP, -Z, -GATE / 2), box(-X, -HX, FLOOR, TOP, GATE / 2, Z)],
    gate: box(-X, -HX, FLOOR, TOP, -GATE / 2, GATE / 2),
};
/** In by the gate, and out on the grass before it. */
export const ON: P3 = { x: -HX + 0.6, y: FLOOR, z: 0 }, OFF: P3 = { x: -X - 0.7, y: 0, z: 0 };
export const atGate = (l: P3) => l.x < -HX && l.x > -X - 1.8 && Math.abs(l.z) < 1.3 && Math.abs(l.y) < 0.9;
