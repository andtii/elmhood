// Älmhult's bus terminal: where each bay is, for the buses' paths (tools/scripts/bus-terminal.ts) and for the poles the client puts up
// (world/props/signSpot.ts, buses/BusStops.tsx). Pure.

export const STATION = 'Älmhult station';

/** The spot the front door stops at, 1.6 m out from the kerb, the kerb on the bus's right; which way the bus stands there; and the map's sign for
 *  the bay, which the map has out in the lanes: its place there and which way it looks. */
export type Bay = { x: number; z: number; dx: number; dz: number; sign: readonly [x: number, z: number, a: number]; /** how far ahead of the door its pole stands, where the pavement ends before POLE_ON */ on?: number };

/** The bays by their letter. A isn't here: it is an ordinary stop on Knutsgatan. No bus gets to C and D as they are drawn (bus-terminal.ts), but they have their signs. */
export const BAYS: Readonly<Record<'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H', Bay>> = {
    B: { x: 62.0, z: 14.4, dx: 0.281, dz: -0.960, sign: [56.53, 13.18, 1.29] },
    C: { x: 51.1, z: 23.2, dx: -0.305, dz: 0.952, sign: [53.33, 24.28, 1.29] },
    D: { x: 47.1, z: 41.2, dx: -0.313, dz: 0.950, sign: [48.1, 41.75, 1.28] },
    E: { x: 46.9, z: 11.5, dx: 0.282, dz: -0.959, sign: [45.88, 11.35, -1.844], on: -1.8 },
    F: { x: 39.8, z: 38.5, dx: 0.310, dz: -0.951, sign: [39.1, 38.08, -1.851] },
    G: { x: 30.4, z: 49.0, dx: -0.190, dz: 0.982, sign: [36.61, 49.44, -1.705] },
    H: { x: 34.4, z: 26.0, dx: -0.262, dz: 0.965, sign: [41.2, 28.09, 0.31] },
};

/** From the front door's spot to the pole on the pavement (m), to the bus's right (the kerb is at 1.6); and so far ahead of the door the pole stands, clear of who gets on. */
const POLE_IN = 2.15, POLE_ON = 0.8;
/** Where a bay's pole stands: on its kerb, just ahead of the front door. */
export function poleAt(b: Bay): [number, number] {
    const on = b.on ?? POLE_ON;
    return [b.x - b.dz * POLE_IN + b.dx * on, b.z + b.dx * POLE_IN + b.dz * on];
}
