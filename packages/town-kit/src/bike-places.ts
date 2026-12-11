// The places at the kit's bicycle hoops (yard.ts). In the game the bicycles standing there can be
// ridden, so the client draws them itself (apps/client/src/bikes/): while `take` is set, hoops
// hand it their places instead of drawing bicycles.

/** Where a bicycle stands, on the ground; `a`: its yaw (the front towards (-sin a, -cos a)),
 *  `pitch`: how far the front is up; `bike`: one lives there. */
export type BikePlace = { x: number; y: number; z: number; a: number; pitch: number; bike: boolean };

export const bikePlaces: { take: ((p: BikePlace) => void) | null } = { take: null };
