// What the boat is like inside (its frame: x to the right, y up from the water, -z ahead), for its drawing, what is
// solid of it and its riders alike. Pure, tested in route.test.ts and boat.test.ts. A made-up boat: no real one's name or look.
import { seatNear, type Cabin, type P3 } from '../vehicles/cabin.ts';

/** Half its width and length, and how far from a jetty it lies (m). */
export const HALF_W = 1.8, HALF_L = 6, GAP = 0.12;
/** The gate in its port rail: its middle and how wide it is (m). */
export const GATE_Z = 0.7, GATE_W = 1.5;
/** The open deck behind the wheelhouse, a little higher than a jetty (swim/jetty.ts `DECK_UP`). */
export const DECK: Cabin = { floor: 0.52, ceil: 3.4, wall: 1.62, front: -2.35, rear: 5.35 };
/** The rail's height over the deck (m). */
export const RAIL = 1.0;
/** Where one may have a leg over the side: with the gate open, this near a jetty along the way (m). */
export const GATE_NEAR = 30;

export type BoatSeat = P3 & { h: number };
/** Benches across, two places each side of the aisle, all facing ahead. */
export const SEATS: readonly BoatSeat[] = [-1.35, 2.3, 3.35, 4.4].flatMap((z) => [-1.25, -0.72, 0.72, 1.25].map((x) => ({ x, y: DECK.floor, z, h: 0.45 })));
const plan = { seats: SEATS };
export const benchNear = (l: P3, taken: Pick<ReadonlySet<number>, 'has'>) => seatNear(plan, l, taken);
/** Where somebody on seat `i` has their feet, and where they stand up: in the aisle. */
export const seatAt = (i: number): P3 => ({ x: SEATS[i]!.x, y: DECK.floor, z: SEATS[i]!.z + 0.12 });
export const upAt = (i: number): P3 => ({ x: 0, y: DECK.floor, z: SEATS[i]!.z + 0.1 });
/** In by the gate, and out on the jetty. */
export const ON: P3 = { x: -0.95, y: DECK.floor, z: GATE_Z }, OFF: P3 = { x: -HALF_W - GAP - 0.6, y: DECK.floor, z: GATE_Z };
/** Is `l` on the jetty before the gate? */
export const atGate = (l: P3) => l.x < -DECK.wall && l.x > -HALF_W - GAP - 2.6 && Math.abs(l.z - GATE_Z) < 1.5 && Math.abs(l.y - DECK.floor) < 0.6;
