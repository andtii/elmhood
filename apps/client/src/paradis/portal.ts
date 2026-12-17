// The portal to Paradisfjället (fjallet/), a little way west of Paradisbacken's top: where it stands,
// which way it faces (towards the top), where one is near enough to be offered it, where walking into
// it takes one through, and where one stands again on coming back. Pure.
import { LANDFORMS } from '@elmhood/protocol';
import type { Clearing } from '../world/nature/clearings.ts';

const hill = LANDFORMS.find((f) => f.sled)!;
/** 25 m west of the top: clear of the trails (30 m) and the lift (31 m). */
export const PORTAL = { x: hill.x - 25, z: hill.z, yaw: -Math.PI / 2, r: 2.2 } as const;
/** Its face's direction: towards the top (east). */
const fx = -Math.sin(PORTAL.yaw), fz = -Math.cos(PORTAL.yaw);

/** How far (x, z) is before its face (+), behind it (-), and to its side. */
export function portalLocal(x: number, z: number): { ahead: number; side: number } {
    const dx = x - PORTAL.x, dz = z - PORTAL.z;
    return { ahead: dx * fx + dz * fz, side: dx * fz - dz * fx };
}
/** Near enough before it to be offered it. */
export function atPortal(x: number, z: number): boolean {
    const p = portalLocal(x, z);
    return p.ahead > -0.5 && p.ahead < 7 && Math.abs(p.side) < 3.5;
}
/** In it: walking into its ring takes one through. */
export function inPortal(x: number, z: number): boolean {
    const p = portalLocal(x, z);
    return Math.abs(p.ahead) < 0.6 && Math.abs(p.side) < PORTAL.r * 0.8;
}
/** Where one stands on coming back: before it, facing the top. */
export const BACK = { x: PORTAL.x + fx * 4, z: PORTAL.z + fz * 4, yaw: PORTAL.yaw + Math.PI };
/** No filler trees round it. */
export const PORTAL_CLEARINGS: Clearing[] = [{ pts: [[PORTAL.x - fx * 4, PORTAL.z - fz * 4], [PORTAL.x + fx * 9, PORTAL.z + fz * 9]], r: 7 }];
