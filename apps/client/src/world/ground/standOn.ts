// What something put down at runtime (a bus stop's own pole, a pavement board) stands on: the
// tiles' ground as the physics has it (pavement, kerb, the terrain; never another thing:
// groundRay.ts), no higher than OVER over the terrain, as for the furniture made with the tile (tops.ts). A ray, asked when it is put down, not each frame.
import { groundUnder } from './groundRay.ts';
import { heightAt } from '../terrain.ts';
import { OVER } from './tops.ts';

/** The height to stand something on at (x, z), and whether the tile's ground was solid there yet (else the terrain, to ask again); null where there is no terrain. */
export function standOn(x: number, z: number): { y: number; sure: boolean } | null {
    const t = heightAt(x, z);
    if (t === null) return null;
    const g = groundUnder(x, t + OVER, z);
    if (g === null) return { y: t, sure: false };
    return { y: g > t - 0.05 && g < t + OVER ? Math.max(t, g) : t, sure: true };
}
