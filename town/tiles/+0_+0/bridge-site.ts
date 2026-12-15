// Where the station footbridge and everything round it stand: the numbers footbridge.ts,
// lifts.ts and the commuters share (refs.md says where each comes from). Plain data and a frame.
// Its heights were read against the top of the rail, so they move with it (onRail, railTop.ts in
// @elmhood/protocol: docs/design/lm-ground.md).
//
// The frame runs along the bridge: `t` metres from its west end towards the east end, `o` metres
// to the south of its middle line (north is negative). World x, z come from P(t, o).

import { onRail } from '@elmhood/protocol';

export type XZ = [number, number];
export type P3 = [number, number, number];

/** The bridge's ends (OSM footway w437879988, bridge=yes). */
export const WEST: XZ = [-35.42, -39.94];
export const EAST: XZ = [17.11, -30.35];
export const SPAN = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
/** along the bridge (west to east) and across it (to the south) */
export const U: XZ = [(EAST[0] - WEST[0]) / SPAN, (EAST[1] - WEST[1]) / SPAN];
export const S: XZ = [-U[1], U[0]];

export const P = (t: number, o: number): XZ => [WEST[0] + U[0] * t + S[0] * o, WEST[1] + U[1] * t + S[1] * o];
/** t of a world point */
export const tOf = (p: XZ) => (p[0] - WEST[0]) * U[0] + (p[1] - WEST[1]) * U[1];
export const oOf = (p: XZ) => (p[0] - WEST[0]) * S[0] + (p[1] - WEST[1]) * S[1];

/** The walking surface of the deck (world y): 7.3 m over the rails, 6.85 m over the square. */
export const DECK = onRail(149.65);
/** half the deck's clear width, between the glass (m) */
export const HALF = 1.6;
/** the glass, and the truss outside it (o) */
export const GLASS_O = 1.66, TRUSS_O = 1.92;
/** from the deck to the underside of the roof (m) */
export const ROOM = 3.0;
/** the deck runs on past the west end to the west lift's passage */
export const T0 = -1.25, T1 = SPAN;

/** Platform tops (rail top + 0.5, as the pipeline writes them in tile.gen.json). */
export const PLATFORM1_Y = onRail(142.86);
/** the island platform (tracks 2 and 3): its OSM north edge, and its tops there */
export const ISLAND_END: [XZ, XZ] = [[-5.76, -17.24], [-0.39, -16.38]];
export const ISLAND_END_Y: [number, number] = [onRail(142.95), onRail(142.94)];
/** tracks 3 and 2 beside the island, as straight lines x(z) over z -40..-16 (town/rail.gen.json) */
export const TRACK3 = (z: number) => -4.59 - 0.18 * (z + 35.5);
export const TRACK2 = (z: number) => 5.15 - 0.185 * (z + 35.5);
/** rail tops of tracks 3 and 2 there, + 0.5 (the island's top at its west and east edges) */
export const ISLAND_Y: [number, number] = [onRail(142.86), onRail(142.85)];
/** the island's edges stand this far from the track middles (as OSM has them at its north end) */
export const ISLAND_EDGE: [number, number] = [2.12, 2.0];
/** the island runs north under the bridge to just past its lift */
export const ISLAND_NORTH = -39.6;

/** The lift cars (inside), the same for all three: room for a wheelchair and a pram. */
export const CAR = { width: 1.4, depth: 2.1, height: 2.3, doorWidth: 1.0, doorHeight: 2.1 };
/** From the car's inside wall to the shaft's inner face, where the landing doors are (the lift
 *  layer's SHAFT_GAP, apps/client/src/lift/types.ts). */
export const GAP = 0.15;
/** the shaft's own wall (glass on its frame) outside that face */
export const SHAFT_WALL = 0.12;

export type LiftSite = {
    id: string;
    /** along the bridge, and the plane of its landing doors (o, north of the deck: negative) */
    t: number;
    door: number;
    /** the floor at the bottom door (world y) and that stop's name */
    bottom: number;
    name: string;
    /** the tower: glazed on a light steel frame with crossed braces (all three, refs.md) */
};

/** Three lifts, each at the north side of the bridge, their doors facing the bridge (south) at
 *  both stops: OSM's highway=elevator nodes n3501428745 (platform 1), n13041009894 (the island)
 *  and n13052710049 (the IKEA side), each at the end of a short passage from the deck. */
export const LIFT_SITES: LiftSite[] = [
    { id: 'ost', t: 52.55, door: -2.4, bottom: PLATFORM1_Y, name: 'Spår 1' },
    { id: 'mitt', t: 35.75, door: -2.4, bottom: onRail(142.89), name: 'Spår 2 och 3' },
    { id: 'vast', t: -0.6, door: -3.0, bottom: onRail(141.95), name: 'Västra sidan' },
];

/** The middle of a lift's car in plan, and its front (out through its doors: south). */
export function carAt(l: LiftSite): { c: XZ; front: XZ } {
    return { c: P(l.t, l.door - GAP - CAR.depth / 2), front: S };
}
