// Cars as moving kinematic colliders, like the trains (physics/TrainColliders.tsx): one body with
// one cuboid per car within RANGE of the player, put at its pose for the new sim time before the
// world steps (the same pose the drawing uses). They are carriers (physics/carriers.ts): a car
// pushes the player out of its way, never down, and you can stand on its roof; loose props are
// shoved by contact.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { CarPose } from '@elmhood/traffic';
import { me } from '../state.ts';
import { onTick, clock } from '../physics/loop.ts';
import { addCarrier, removeCarrier, newCarrier, moveCarrier, type Carrier } from '../physics/carriers.ts';
import { traffic } from './store.ts';
import { carModels, modelOf } from './models.ts';
import { carGround, newGround } from './ground.ts';
import { carMatrix } from './Cars.tsx';

/** Cars farther than this from the player have no collider (m). */
export const RANGE = 80;

type CarBody = { body: RAPIER.RigidBody; collider: RAPIER.Collider; carrier: Carrier; seen: boolean };

export const CarColliders = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const cars = new Map<number, CarBody>();
    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const ground = newGround();
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);
    const tr = { x: 0, y: 0, z: 0 }, rot = { x: 0, y: 0, z: 0, w: 1 };

    const create = (world: RAPIER.World, kind: number, id: number, at: Matrix4): CarBody => {
        const model = carModels()[modelOf(kind, id)]!;
        at.decompose(v, q, one);
        const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
            .setTranslation(v.x, v.y, v.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
        const hx = model.width / 2, hy = model.height / 2 - 0.1, hz = model.len / 2;
        const collider = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, hy + 0.2, 0).setFriction(0.8), body);
        const carrier = newCarrier(at, { cx: 0, cy: hy + 0.2, cz: 0, hx, hy, hz });
        addCarrier(collider.handle, carrier);
        return { body, collider, carrier, seen: true };
    };

    const drop = (world: RAPIER.World | null, id: number, c: CarBody) => {
        removeCarrier(c.collider.handle);
        if (world) world.removeRigidBody(c.body);
        cars.delete(id);
    };

    const off = onTick('pre', (_dt, world) => {
        const view = traffic.view;
        const t = clock.t, snapped = clock.snapped;
        const px = me.position.x, pz = me.position.z;
        for (const c of cars.values()) c.seen = false;
        if (view) {
            for (const id of view.cars.keys()) {
                if (!view.pose(id, t, pose)) continue;
                const dx = pose.x - px, dz = pose.z - pz;
                if (dx * dx + dz * dz > RANGE * RANGE) continue;
                if (!carGround(id, pose, ground)) continue;
                carMatrix(pose, ground, m, q, e, v, one);
                let c = cars.get(id);
                if (!c) { cars.set(id, (c = create(world, pose.kind, id, m))); continue; }
                c.seen = true;
                moveCarrier(c.carrier, m, (t - clock.prev) / 1000, snapped);
                m.decompose(v, q, one);
                tr.x = v.x; tr.y = v.y; tr.z = v.z;
                rot.x = q.x; rot.y = q.y; rot.z = q.z; rot.w = q.w;
                // moved by pose, not velocity: the carrier rules carry riders exactly (carriers.ts)
                c.body.setTranslation(tr, true);
                c.body.setRotation(rot, true);
            }
        }
        for (const [id, c] of cars) if (!c.seen) drop(world, id, c);
    });

    ctx.onUnmounted(() => {
        off();
        for (const [id, c] of cars) drop(rapier.world ?? null, id, c);
    });
    return () => null;
});
