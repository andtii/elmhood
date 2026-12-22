// Cars as solid boxes that move: a kinematic body with one cuboid each, a carrier (physics/carriers.ts),
// put at its pose each tick. The town's cars (CarColliders.tsx) and the taxis players drive (taxi/Taxis.tsx).
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { addCarrier, removeCarrier, newCarrier, moveCarrier, type Carrier } from '../physics/carriers.ts';
import type { CarModel } from './models.ts';

/** Cars farther than this from the player have no collider (m). */
export const RANGE = 80;

type CarBody = { body: RAPIER.RigidBody; collider: RAPIER.Collider; carrier: Carrier; seen: boolean };

export class CarBodies {
    private readonly cars = new Map<number, CarBody>();
    private readonly q = new Quaternion();
    private readonly v = new Vector3();
    private readonly s = new Vector3();
    private readonly tr = { x: 0, y: 0, z: 0 };
    private readonly rot = { x: 0, y: 0, z: 0, w: 1 };

    constructor(private readonly R: typeof RAPIER) {}

    begin() { for (const c of this.cars.values()) c.seen = false; }

    /** Car `id`, a `model`, is at `m` this tick, which covered `dt` s (`snapped`: the clock jumped). */
    put(world: RAPIER.World, id: number, model: () => Pick<CarModel, 'width' | 'height' | 'len'>, m: Matrix4, dt: number, snapped: boolean) {
        const { v, q, tr, rot } = this, c = this.cars.get(id);
        m.decompose(v, q, this.s);
        if (!c) { this.cars.set(id, this.create(world, model(), m)); return; }
        c.seen = true;
        moveCarrier(c.carrier, m, dt, snapped);
        tr.x = v.x; tr.y = v.y; tr.z = v.z;
        rot.x = q.x; rot.y = q.y; rot.z = q.z; rot.w = q.w;
        // moved by pose, not velocity: the carrier rules carry riders exactly (carriers.ts)
        c.body.setTranslation(tr, true);
        c.body.setRotation(rot, true);
    }

    private create(world: RAPIER.World, model: Pick<CarModel, 'width' | 'height' | 'len'>, at: Matrix4): CarBody {
        const { v, q, R } = this;
        const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
            .setTranslation(v.x, v.y, v.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
        const hx = model.width / 2, hy = model.height / 2 - 0.1, hz = model.len / 2;
        const collider = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, hy + 0.2, 0).setFriction(0.8), body);
        const carrier = newCarrier(at, { cx: 0, cy: hy + 0.2, cz: 0, hx, hy, hz });
        addCarrier(collider.handle, carrier);
        return { body, collider, carrier, seen: true };
    }

    /** Takes away those not put since `begin`. */
    end(world: RAPIER.World | null) { for (const [id, c] of this.cars) if (!c.seen) this.drop(world, id, c); }
    clear(world: RAPIER.World | null) { for (const [id, c] of this.cars) this.drop(world, id, c); }

    private drop(world: RAPIER.World | null, id: number, c: CarBody) {
        removeCarrier(c.collider.handle);
        if (world) world.removeRigidBody(c.body);
        this.cars.delete(id);
    }
}
