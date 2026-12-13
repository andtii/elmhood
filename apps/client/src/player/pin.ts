// A camera held still at a given pose, for a picture from where a real photo was taken (the probe's
// `look`, `pnpm photos compare`, AGENTS.md section 34). The player stays wherever they are.
import type { PerspectiveCamera } from 'three';
import { standAt } from '../world/terrain.ts';

/** How high a phone is held (m). */
const HELD = 1.55;

/** World metres (`y`: how high the camera is, else a phone's height above the ground); radians (yaw as a player's, pitch up from the horizon); the picture's height in degrees. */
export type Pin = { x: number; y?: number; z: number; yaw: number; pitch: number; fov: number };

export const pin = { at: null as Pin | null };

let own = 0;

/** Puts the camera at the pin, if there is one, and back to its own view angle after. */
export function pinCamera(cam: PerspectiveCamera): boolean {
    const p = pin.at;
    const fov = p ? p.fov : own;
    if (p && !own) own = cam.fov;
    if (!p) own = 0;
    if (fov && cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (!p) return false;
    cam.position.set(p.x, p.y ?? (standAt(p.x, p.z) ?? 0) + HELD, p.z);
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    return true;
}
