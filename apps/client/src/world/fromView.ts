// How far something is from where one looks: what is behind the camera counts as farther. Pure.
import type { Camera } from 'three';

/** So much farther (m) is what one has behind one. */
export const BEHIND = 100;

/** From the camera to (x, z), over the ground. */
export function fromView(cam: Pick<Camera, 'matrixWorld'>, [x, z]: readonly [number, number]): number {
    const e = cam.matrixWorld.elements, dx = x - e[12]!, dz = z - e[14]!;   // (it looks along its own −z)
    return Math.hypot(dx, dz) + (dx * e[8]! + dz * e[10]! > 0 ? BEHIND : 0);
}
