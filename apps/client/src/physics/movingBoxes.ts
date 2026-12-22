// Something that moves as one and that people stand in or on (a bus, a lift's car, a boat): boxes without a body,
// moved by pose each tick. (Rapier's character controller sticks now and then on a kinematic body's floor while walking
// across it, never on a loose collider's.) One of them is the floor, a carrier (carriers.ts): whoever stands on it
// rides along. Tested with the real player body through the lift (lift/bodies.test.ts) and in movingBoxes.test.ts.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { addCarrier, moveCarrier, newCarrier, removeCarrier, type Carrier } from './carriers.ts';

type R = typeof RAPIER;

export class MovingBoxes {
    private readonly parts: { col: RAPIER.Collider; off: Vector3 }[] = [];
    private readonly pos = new Vector3();
    private readonly q = new Quaternion();
    private readonly at = new Vector3();
    private readonly scl = new Vector3();
    private readonly pose: Matrix4;
    private carried: { floor: RAPIER.Collider; carrier: Carrier } | null = null;

    /** `at`: where it stands now (its frame -> world, rigid). */
    constructor(private readonly R: R, private readonly world: RAPIER.World, at: Matrix4) {
        this.pose = at.clone();
        at.decompose(this.pos, this.q, this.scl);
    }

    /** A box of half extents (hx, hy, hz) with its middle at (cx, cy, cz) in its frame. */
    box(hx: number, hy: number, hz: number, cx: number, cy: number, cz: number): RAPIER.Collider {
        const off = new Vector3(cx, cy, cz), w = this.at.copy(off).applyQuaternion(this.q).add(this.pos);
        const col = this.world.createCollider(this.R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(w.x, w.y, w.z)
            .setRotation({ x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w }).setFriction(0.9));
        this.parts.push({ col, off });
        return col;
    }

    /** The floor: a box that carries whoever stands on it. */
    floor(hx: number, hy: number, hz: number, cx: number, cy: number, cz: number): { floor: RAPIER.Collider; carrier: Carrier } {
        const floor = this.box(hx, hy, hz, cx, cy, cz), carrier = newCarrier(this.pose, { cx, cy, cz, hx, hy, hz });
        addCarrier(floor.handle, carrier);
        return (this.carried = { floor, carrier });
    }

    /** What its floor carries by. */
    get carrier(): Carrier | null { return this.carried?.carrier ?? null; }

    /** Before the world steps: to `next`, over `dt` s of the sim's time (`snapped`: its clock jumped). */
    move(next: Matrix4, dt: number, snapped: boolean) {
        if (this.carried) moveCarrier(this.carried.carrier, next, dt, snapped);
        if (this.pose.equals(next)) return;
        this.pose.copy(next);
        next.decompose(this.pos, this.q, this.scl);
        const rot = { x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w };
        for (const { col, off } of this.parts) {
            const w = this.at.copy(off).applyQuaternion(this.q).add(this.pos);
            col.setTranslation({ x: w.x, y: w.y, z: w.z });
            col.setRotation(rot);
        }
    }

    dispose() {
        if (this.carried) removeCarrier(this.carried.floor.handle);
        for (const { col } of this.parts) this.world.removeCollider(col, false);
        this.parts.length = 0;
    }
}
