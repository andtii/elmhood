// What is in a bicycle's way: its front wheel is well ahead of the player's own body, and it can't
// climb stairs.
import { sim } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { heightAt } from '../world/terrain.ts';
import { under } from './wheelGround.ts';

const FIXED = 2 | 4 | 8;
/** The front of the front wheel, and a little more (m). */
const NOSE = 0.95;
/** It looks this far ahead for a step, and this high is too high (m). */
const LOOK = 0.9, STEP = 0.3;
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };

/** Is what is met at (x, y, z) the open ground itself? A hill is no step and no wall: how steep it may be the body knows (BIKE_SLOPE). */
const isGround = (x: number, y: number, z: number) => { const g = heightAt(x, z); return g !== null && Math.abs(g - y) < 0.12; };

/** The most speed (m/s) forward at (x, y, z) going `yaw`, its front up by `pitch`. */
export function headway(x: number, y: number, z: number, yaw: number, pitch: number, v: number): number {
    if (!sim.world) return 99;
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw), c = Math.cos(pitch);
    const h = under(x + dx * LOOK, y, z + dz * LOOK);
    if (h !== null && h - y > STEP && !isGround(x + dx * LOOK, h, z + dz * LOOK)) return 0;
    ray.origin.x = x; ray.origin.y = y + 0.6; ray.origin.z = z;
    ray.dir.x = dx * c; ray.dir.y = Math.sin(pitch); ray.dir.z = dz * c;
    const hit = sim.world.castRay(ray as never, NOSE + Math.max(0, v) * 0.3, true, FIXED, GROUND_QUERY_GROUPS);
    if (!hit) return 99;
    const d = hit.timeOfImpact;
    return isGround(x + ray.dir.x * d, ray.origin.y + ray.dir.y * d, z + ray.dir.z * d) ? 99 : Math.max(0, (d - NOSE) * 6);
}

/** Nothing stands within `d` metres of (x, y, z) in direction (dx, dz). */
export function clear(x: number, y: number, z: number, dx: number, dz: number, d: number): boolean {
    if (!sim.world) return true;
    ray.origin.x = x; ray.origin.y = y + 0.6; ray.origin.z = z;
    ray.dir.x = dx; ray.dir.y = 0; ray.dir.z = dz;
    return !sim.world.castRay(ray as never, d, true, FIXED, GROUND_QUERY_GROUPS);
}

/** Where a bicycle is left that one gets off at (x, y, z), facing `yaw`: beside us, or where we stand; and as far back or forward as keeps both its
 *  wheels out of the wall one rode up to. */
export function leftAt(x: number, y: number, z: number, yaw: number): { x: number; z: number } {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
    for (const back of [0, 0.3, 0.6, 0.9, -0.3, -0.6]) for (const side of [0.55, -0.55, 0]) {
        const px = x + rx * side - fx * back, pz = z + rz * side - fz * back, s = Math.sign(side);
        // (nothing between us and it, by its handlebars, or at either wheel)
        if (side && !clear(x, y, z, rx * s, rz * s, 0.9)) continue;
        if (back && !clear(x, y, z, -fx * Math.sign(back), -fz * Math.sign(back), Math.abs(back))) continue;
        if (clear(px, y, pz, fx, fz, NOSE) && clear(px, y, pz, -fx, -fz, NOSE)) return { x: px, z: pz };
    }
    return { x, z };
}
