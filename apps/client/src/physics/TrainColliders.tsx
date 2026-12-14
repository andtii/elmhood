// Trains as moving kinematic colliders: one body with one cuboid (what the car's model says is solid)
// per car within RANGE of the player. Each tick, before the world steps, every car is put at its
// pose for the new sim time, the same pose the drawing uses (trains/carPose.ts). The cars are
// carriers (carriers.ts): the player rides on them and is pushed out of their way. Loose props
// are shoved aside by contact (no velocity is given to the bodies, see below).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { me } from '../state.ts';
import { poseAt, type Pose } from '../trains/plan.ts';
import { carFrame, currentPlans, newAt } from '../trains/carPose.ts';
import type { CarType } from '../trains/models.ts';
import { carModel } from '../trains/modelWorker.ts';
import { onTick, clock } from './loop.ts';
import { addCarrier, removeCarrier, newCarrier, moveCarrier, type Carrier } from './carriers.ts';

/** Cars farther than this from the player have no collider (m). */
export const RANGE = 400;

type CarBody = { body: RAPIER.RigidBody; collider: RAPIER.Collider; carrier: Carrier; seen: boolean };

export const TrainColliders = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const boxes = new Map<CarType, Box3>();
    const boxOf = (t: CarType) => {
        let b = boxes.get(t);
        if (!b) {
            const model = carModel(t);
            if (!model) return null;   // (not made yet, nor drawn)
            const { box, width } = model;
            b = new Box3(new Vector3(box.x0, box.y0, -width), new Vector3(box.x1, box.y1, width));
            boxes.set(t, b);
        }
        return b;
    };

    const cars = new Map<string, CarBody>();
    const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
    const A = newAt(), B = newAt();
    const m = new Matrix4(), pos = new Vector3(), quat = new Quaternion(), scl = new Vector3();
    const size = new Vector3(), centre = new Vector3();

    const create = (world: RAPIER.World, type: CarType, at: Matrix4): CarBody | null => {
        const box = boxOf(type);
        if (!box) return null;
        at.decompose(pos, quat, scl);
        const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
            .setTranslation(pos.x, pos.y, pos.z).setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }));
        box.getSize(size); box.getCenter(centre);
        const collider = world.createCollider(R.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
            .setTranslation(centre.x, centre.y, centre.z).setFriction(0.8), body);
        const carrier = newCarrier(at, { cx: centre.x, cy: centre.y, cz: centre.z, hx: size.x / 2, hy: size.y / 2, hz: size.z / 2 });
        addCarrier(collider.handle, carrier);
        return { body, collider, carrier, seen: true };
    };

    const drop = (world: RAPIER.World, key: string, c: CarBody) => {
        removeCarrier(c.collider.handle);
        world.removeRigidBody(c.body);
        cars.delete(key);
    };

    const off = onTick('pre', (_dt, world) => {
        const t = clock.t, snapped = clock.snapped;
        const px = me.position.x, pz = me.position.z;
        for (const c of cars.values()) c.seen = false;
        for (const pl of currentPlans()) {
            if (!poseAt(pl, t, pose)) continue;
            const l = pose.line;
            pl.cars.forEach((car, ci) => {
                if (!carFrame(l, pose.head, car, m, A, B)) return;
                const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
                if (Math.hypot(cx - px, cz - pz) > RANGE) return;
                const key = `${pl.call.id}:${ci}`;
                const c = cars.get(key);
                if (!c) { const made = create(world, car.type, m); if (made) cars.set(key, made); return; }
                c.seen = true;
                m.decompose(pos, quat, scl);
                moveCarrier(c.carrier, m, (t - clock.prev) / 1000, snapped);
                const tr = { x: pos.x, y: pos.y, z: pos.z }, rot = { x: quat.x, y: quat.y, z: quat.z, w: quat.w };
                // moved by pose, not by velocity: Rapier's character controller follows platforms
                // that have a velocity, which would carry riders twice (we carry them ourselves,
                // exactly, rotation and clock snaps included: carriers.ts)
                c.body.setTranslation(tr, true);
                c.body.setRotation(rot, true);
            });
        }
        for (const [key, c] of cars) if (!c.seen) drop(world, key, c);
    });

    ctx.onUnmounted(() => {
        off();
        const world = rapier.world;
        for (const [key, c] of cars) {
            removeCarrier(c.collider.handle);
            if (world) world.removeRigidBody(c.body);
            cars.delete(key);
        }
    });
    return () => null;
});
