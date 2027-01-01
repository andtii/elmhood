// The way in to the BMX game: the main door of the old furniture factory in Diö (the tile's building w368690226, its
// bay 18 of the long front). Where one is near enough to be offered it, where walking into it takes one in, and where one
// stands again on coming out. Pure. Move the house and this moves too.
import type { Clearing } from '../world/nature/clearings.ts';
import { placeOf } from '../portalgame/place.ts';

/** The middle of the door's step, just out from the wall, facing the road. */
export const PORTAL = { x: 5162.15, z: -9898.25, yaw: Math.atan2(-0.979, -0.202) } as const;
const place = placeOf({ ...PORTAL, half: 1.1 });
export const atPortal = place.at, inPortal = place.inside;
/** Coming out: some metres before the door with one's back to it. */
export const BACK = { ...place.before(5), yaw: PORTAL.yaw } as const;
/** Where the map puts one: before it, facing it. */
export const FRONT = { ...place.before(5), yaw: PORTAL.yaw + Math.PI } as const;
const out = place.before(9);
/** No filler trees in the way. */
export const BMX_CLEARINGS: Clearing[] = [{ pts: [[PORTAL.x, PORTAL.z], [out.x, out.z]], r: 4 }];
