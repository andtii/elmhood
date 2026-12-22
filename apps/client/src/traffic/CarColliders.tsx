// Cars as moving kinematic colliders, like the trains (physics/TrainColliders.tsx): one body with
// one cuboid per car within RANGE of the player, put at its pose for the new sim time before the
// world steps (the same pose the drawing uses). They are carriers (physics/carriers.ts): a car
// pushes the player out of its way, never down, and you can stand on its roof; loose props are
// shoved by contact.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { CarPose } from '@elmhood/traffic';
import { me } from '../state.ts';
import { onTick, clock } from '../physics/loop.ts';
import { traffic } from './store.ts';
import { drivenModel } from './rare.ts';
import { carGround, newGround } from './ground.ts';
import { carMatrix } from './Cars.tsx';
import { CarBodies, RANGE } from './carBodies.ts';

export const CarColliders = component((ctx) => {
    const rapier = useRapier(), cars = new CarBodies(rapier.rapier!);
    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const ground = newGround();
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);

    const off = onTick('pre', (_dt, world) => {
        const view = traffic.view;
        const t = clock.t, snapped = clock.snapped;
        const px = me.position.x, pz = me.position.z;
        cars.begin();
        if (view) {
            for (const id of view.cars.keys()) {
                if (!view.pose(id, t, pose)) continue;
                const dx = pose.x - px, dz = pose.z - pz;
                if (dx * dx + dz * dz > RANGE * RANGE) continue;
                if (!carGround(id, pose, ground)) continue;
                cars.put(world, id, () => drivenModel(pose.kind, id), carMatrix(pose, ground, m, q, e, v, one), (t - clock.prev) / 1000, snapped);
            }
        }
        cars.end(world);
    });

    ctx.onUnmounted(() => { off(); cars.clear(rapier.world ?? null); });
    return () => null;
});
