// The emergency vehicles standing at Blåljushuset (assets/vehicles/blaljus): a fire engine in the
// yard by the wash bay, the turntable ladder on the north apron, police cars in their yard and by
// their door. Parked: lamps off, the same for everyone. Their places are plain data; the drawing and
// the colliders (building.tsx) both go by them.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { emergencyFleet, emergencyModels, FIRE_ENGINE, POLICE_CAR, TURNTABLE_LADDER } from '../../../../../assets/vehicles/blaljus/index.ts';
import { lerp, POLICE_YARD, type XZ } from './plan.ts';

/** A vehicle standing at (x, z) with its nose towards `to` (a direction). */
export type Parked = { model: number; x: number; z: number; to: XZ };

const Y = POLICE_YARD;
/** a bay in the police's yard: `t` along it from north to south, its nose to the building */
const policeBay = (t: number): Parked => {
    const a = lerp(Y[0], Y[3], t), b = lerp(Y[1], Y[2], t), [x, z] = lerp(a, b, 0.32);
    return { model: POLICE_CAR, x, z, to: [a[0] - b[0], a[1] - b[1]] };
};

export const PARKED: Parked[] = [
    { model: FIRE_ENGINE, x: -486.2, z: 1081.0, to: [0.06, 1] },
    { model: TURNTABLE_LADDER, x: -502.3, z: 1001.6, to: [-0.99, -0.143] },
    policeBay(0.21),
    policeBay(0.65),
    // by the police's door, in the second visitors' bay, its nose to the wall
    { model: POLICE_CAR, x: -528.2, z: 1098.4, to: [0.99, 0.143] },
];

/** Each model's length, width and height (m), as emergencyModels() builds them: for the colliders,
 *  which are made when the tile loads, before anything needs the models drawn (building the three
 *  takes a stall of its own). parked.test.ts checks they agree. */
export const SIZE: Record<number, { len: number; width: number; height: number }> = {
    [FIRE_ENGINE]: { len: 8.6, width: 2.55, height: 3.92 },
    [TURNTABLE_LADDER]: { len: 10.2, width: 2.55, height: 3.28 },
    [POLICE_CAR]: { len: 4.94, width: 1.88, height: 1.68 },
};

/** The heading (yaw about y) that turns a vehicle's nose (-z) towards `to`. */
export const yawTo = ([dx, dz]: XZ) => Math.atan2(-dx, -dz);

/**
 * Puts them in the fleet, standing on the ground (`ground` gives its height), near models within
 * `near` metres of (px, pz). Returns the fleet's root to add to the scene.
 */
export function parkAll(ground: (x: number, z: number) => number, px: number, pz: number, near: number) {
    const fleet = emergencyFleet(), models = emergencyModels(), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1);
    fleet.park(() => {
        PARKED.forEach((p, i) => {
            m.compose(new Vector3(p.x, ground(p.x, p.z), p.z), q.setFromAxisAngle(up, yawTo(p.to)), one);
            const d = Math.hypot(p.x - px, p.z - pz);
            fleet.push(p.model, d < near, m, models[p.model]!.paint, 0, 0, 0, 0.9, 0, 0, 0, (i * 0.37) % 1);
        });
    });
    fleet.flush();
    return fleet;
}
