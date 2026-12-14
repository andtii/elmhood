// Things placed in the town at world coordinates that aren't a tile's buildings, which the animals keep clear of
// as they keep clear of walls (herds.ts obstaclesNear): their footprints on the ground, as rings in world (x, z).
// Plain data, filled when this module loads, before any herd is made, so every client makes the same herds.
// A core area adds its own here; a tile's hand-placed things can come the same way.
import { footprint, SOLIDS } from '../events/place.ts';

export type XZ = [number, number];

const rings: XZ[][] = [];

/** Adds footprints (rings in world x, z) the animals keep clear of. */
export function addPlaced(list: XZ[][]) { for (const f of list) if (f.length >= 3) rings.push(f); }

/** Every footprint added. */
export const placedRings = (): readonly XZ[][] => rings;

// the event billboard's trailer on Stortorget (events/place.ts)
addPlaced(SOLIDS.map((b) => footprint(b)));
