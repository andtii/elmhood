// Where a car's wheels are: the road height under its front and rear axles (heights.ts), giving
// its height and pitch.
import type { CarPose } from '@elmhood/traffic';
import { traffic } from './store.ts';
import { roadHeight } from './heights.ts';

export type Ground = { y: number; pitch: number };
export const newGround = (): Ground => ({ y: 0, pitch: 0 });

/** Fills `out` for car `id` at `pose`; false when the ground under it isn't loaded. */
export function carGround(id: number, pose: CarPose, out: Ground): boolean {
    const g = traffic.graph, c = traffic.view?.cars.get(id);
    if (!g || !c) return false;
    const path = g.paths[c.cur.lane];
    const edge = path.edge >= 0 ? g.edgeIds[path.edge] : '';
    const half = pose.len * 0.33;
    const fx = -Math.sin(pose.yaw) * half, fz = -Math.cos(pose.yaw) * half;
    const hf = roadHeight(edge, pose.x + fx, pose.z + fz);
    const hr = roadHeight(edge, pose.x - fx, pose.z - fz);
    if (hf === null || hr === null) return false;
    out.y = (hf + hr) / 2;
    out.pitch = Math.atan2(hf - hr, 2 * half);
    return true;
}
