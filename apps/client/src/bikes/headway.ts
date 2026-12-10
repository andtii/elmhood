// What is in a bicycle's way: its front wheel is well ahead of the player's own body, and it can't
// climb stairs.
import { sim } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { under } from './wheelGround.ts';

const FIXED = 2 | 4 | 8;
/** The front of the front wheel, and a little more (m). */
const NOSE = 0.95;
/** It looks this far ahead for a step, and this high is too high (m). */
const LOOK = 0.9, STEP = 0.3;
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };

/** The most speed (m/s) forward at (x, y, z) going `yaw`, its front up by `pitch`. */
export function headway(x: number, y: number, z: number, yaw: number, pitch: number, v: number): number {
    if (!sim.world) return 99;
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw), c = Math.cos(pitch);
    const h = under(x + dx * LOOK, y, z + dz * LOOK);
    if (h !== null && h - y > STEP) return 0;
    ray.origin.x = x; ray.origin.y = y + 0.6; ray.origin.z = z;
    ray.dir.x = dx * c; ray.dir.y = Math.sin(pitch); ray.dir.z = dz * c;
    const hit = sim.world.castRay(ray as never, NOSE + Math.max(0, v) * 0.3, true, FIXED, GROUND_QUERY_GROUPS);
    return hit ? Math.max(0, (hit.timeOfImpact - NOSE) * 6) : 99;
}

/** Nothing stands within `d` metres of (x, y, z) in direction (dx, dz). */
export function clear(x: number, y: number, z: number, dx: number, dz: number, d: number): boolean {
    if (!sim.world) return true;
    ray.origin.x = x; ray.origin.y = y + 0.6; ray.origin.z = z;
    ray.dir.x = dx; ray.dir.y = 0; ray.dir.z = dz;
    return !sim.world.castRay(ray as never, d, true, FIXED, GROUND_QUERY_GROUPS);
}
