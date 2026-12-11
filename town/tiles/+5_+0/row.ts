// The frame the whole Willys row is built in (the building w260545487, its canopy w1421583068 and
// the car park in tile.tsx): u runs along the shop fronts from their south-west corner (Jem & Fix)
// to the north-east one (Animalix), v out from them over the car park, y up from the pavement.
import { LocalFrame, type XZ } from '@elmhood/town-kit';

/** The front's two ends, from the footprint of w260545487. */
const SW: XZ = [1389.6, -77], NE: XZ = [1491.4, -170.4];
export const FRONT = Math.hypot(NE[0] - SW[0], NE[1] - SW[1]);
/** How deep the row is: Jem & Fix to Apoteket, and from Willys on. */
export const DEPTH = 48.4, DEEP = 60.9;
/** The pavement's height over the sea. */
export const FLOOR = 145.72;

export const rowFrame = () => new LocalFrame(SW[0], SW[1], Math.atan2(NE[1] - SW[1], NE[0] - SW[0]), FLOOR);

/** The gables: from u to u, their ridge, and how high it is. They share the valleys between them. */
export const GABLES = [
    { a0: 0, a1: 24, peak: 12, top: 10.4 },          // Jem & Fix
    { a0: 24, a1: 40, peak: 32, top: 10.2 },         // Iittala outlet
    { a0: 40, a1: 72, peak: 56.5, top: 12 },         // Kronans Apotek
    { a0: 72, a1: 120, peak: 96.2, top: 12.6 },      // Willys
    { a0: 120, a1: FRONT, peak: 129.2, top: 9.8 },   // Animalix
] as const;
export const EAVE = 6.8;

/** The shops' entrances: where, how wide the glass is, and how wide the porch over it. */
export const ENTRANCES = [
    { u: 12, glass: 5.6, porch: 7.4, at: 11.6 },
    { u: 34.2, glass: 5.6, porch: 7.4, at: 34.6 },
    { u: 57.2, glass: 5.6, porch: 7.4, at: 57.2 },
    { u: 99.4, glass: 5.4, porch: 6.4, at: 99.4 },
    { u: 129.4, glass: 6.2, porch: 7.6, at: 129.4 },
] as const;

/** The canopy along the fronts: between these distances from the wall. */
export const CANOPY = { v0: 2.1, v1: 5.2, y0: 3.0, y1: 3.28, u0: -1.2, u1: 139.4 } as const;
