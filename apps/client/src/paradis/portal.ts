// The portal to Paradisfjället (fjallet/), a little way west of Paradisbacken's top: where it stands,
// which way it faces (towards the top), where one is near enough to be offered it, where walking into
// it takes one through, and where one stands again on coming back. Pure.
import { LANDFORMS } from '@elmhood/protocol';
import type { Clearing } from '../world/nature/clearings.ts';
import { placeOf } from '../portalgame/place.ts';

const hill = LANDFORMS.find((f) => f.sled)!;
/** 25 m west of the top: clear of the trails (30 m) and the lift (31 m). */
export const PORTAL = { x: hill.x - 25, z: hill.z, yaw: -Math.PI / 2, r: 2.2 } as const;
const place = placeOf({ ...PORTAL, half: PORTAL.r * 0.8 });
/** How far (x, z) is before its face; near enough to be offered it; in its ring. */
export const portalLocal = place.local, atPortal = place.at, inPortal = place.inside;
/** Where one stands on coming back: before it, facing the top, so walking on takes one away from it; and so far out that the camera behind one
 *  is before it too, not looking through its light. */
export const BACK = { ...place.before(9), yaw: PORTAL.yaw };
/** Where the map puts one: before it, facing it. */
export const FRONT = { ...place.before(5.5), yaw: PORTAL.yaw + Math.PI };
/** No filler trees round it. */
const behind = place.before(-4), ahead = place.before(9);
export const PORTAL_CLEARINGS: Clearing[] = [{ pts: [[behind.x, behind.z], [ahead.x, ahead.z]], r: 7 }];
