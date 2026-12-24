// Where a car's wheels are: the road height under its front and rear axles (heights.ts), giving
// its height and pitch.
import type { CarPose } from '@elmhood/traffic';
import { traffic } from './store.ts';
import { heightOn } from './heights.ts';
import { heightAt } from '../world/terrain.ts';

export type Ground = { y: number; pitch: number };
export const newGround = (): Ground => ({ y: 0, pitch: 0 });

/** Fills `out` for car `id` at `pose`; false when the ground under it isn't loaded. */
export function carGround(id: number, pose: CarPose, out: Ground): boolean {
    const road = traffic.view?.roadOf(id) ?? null;
    if (road === null) return false;
    const half = pose.len * 0.33;
    const fx = -Math.sin(pose.yaw) * half, fz = -Math.cos(pose.yaw) * half;
    const hf = heightOn(road, pose.x + fx, pose.z + fz);
    const hr = heightOn(road, pose.x - fx, pose.z - fz);
    if (hf === null || hr === null) return false;
    out.y = (hf + hr) / 2;
    out.pitch = Math.atan2(hf - hr, 2 * half);
    return true;
}

/** How high the road lies `ahead` m straight on from car `id`'s middle; null where that isn't known. */
export function heightAhead(id: number, pose: CarPose, ahead: number): number | null {
    const road = traffic.view?.roadOf(id) ?? null, x = pose.x - Math.sin(pose.yaw) * ahead, z = pose.z - Math.cos(pose.yaw) * ahead;
    return road === null ? heightAt(x, z) : heightOn(road, x, z);
}
