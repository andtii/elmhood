// The portal to the flying game in the town (site.ts): which way it faces, where one is near enough to be offered it,
// where walking into it takes one through, and where one stands again on coming back without having flown. Pure.
import type { Clearing } from '../world/nature/clearings.ts';
import { placeOf } from '../portalgame/place.ts';
import { SITE } from './site.ts';

/** It faces south, towards the houses one comes from. */
export const PORTAL = { ...SITE, yaw: Math.PI } as const;
const place = placeOf({ ...PORTAL, half: 1.3 });
export const atPortal = place.at, inPortal = place.inside;
export const BACK = { x: PORTAL.x, z: PORTAL.z + 4.5, yaw: PORTAL.yaw } as const;
/** No filler trees round it. */
export const FLYG_CLEARINGS: Clearing[] = [{ pts: [[PORTAL.x, PORTAL.z - 2], [PORTAL.x, PORTAL.z + 9]], r: 6 }];
