// A lift's colliders, as plain code over a Rapier world (tested in bodies.test.ts with the real
// player body). The car is a set of colliders without a body, moved by pose each tick (Rapier's
// character controller sticks now and then on a kinematic body's floor while walking across it,
// never on a loose or fixed collider's): its floor is a carrier
// (physics/carriers.ts), so whoever stands on it rides; its walls and roof keep you in, with a
// doorway on each side it has doors, filled by a blocker while those doors are shut. Each stop has
// a fixed blocker in its landing doorway, there whenever that landing's doors aren't open, so
// nobody walks into an empty shaft, and a sill under the doorway.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { addCarrier, moveCarrier, newCarrier, removeCarrier, type Carrier } from '../physics/carriers.ts';
import { doorPlane, liftYaw, toWorld, WALL } from './geom.ts';
import type { LiftState } from './machine.ts';
import { SHAFT_GAP, type Lift } from './types.ts';

type R = typeof RAPIER;
/** Doors at least this open don't block: someone stepping into closing doors gets into the doorway,
 *  where the sensor (machine.ts) opens them again. */
export const PASSABLE = 0.5;
const FLOOR = 0.3;   // the car's floor slab, under its top

/** The sides of the car that have doors (1 front, -1 back). */
export function doorSides(l: Lift): (1 | -1)[] {
    return ([1, -1] as const).filter((s) => l.stops.some((st) => st.side === s));
}

/** Is the car's door on `side` open enough to pass, and the landing door of stop `k`? */
export function carDoorOpen(l: Lift, s: LiftState, side: 1 | -1): boolean {
    return s.phase !== 'moving' && s.doors >= PASSABLE && l.stops[s.stop]!.side === side && Math.abs(s.y - l.stops[s.stop]!.y) < 0.02;
}
export function landingOpen(l: Lift, s: LiftState, k: number): boolean {
    return s.phase !== 'moving' && s.stop === k && s.doors >= PASSABLE && Math.abs(s.y - l.stops[k]!.y) < 0.02;
}

export class LiftBodies {
    readonly floor: RAPIER.Collider;
    readonly carrier: Carrier;
    private readonly carDoors: { side: 1 | -1; col: RAPIER.Collider }[] = [];
    /** the car's colliders and where each sits in the car's frame */
    private readonly parts: { col: RAPIER.Collider; off: Vector3 }[] = [];
    private readonly at = new Vector3();
    private readonly fixed: RAPIER.RigidBody;
    private readonly landings: RAPIER.Collider[] = [];
    private readonly q = new Quaternion();
    private readonly m = new Matrix4();
    private readonly pos = new Vector3();
    private readonly one = new Vector3(1, 1, 1);
    private lastY = NaN;

    constructor(R: R, private readonly world: RAPIER.World, private readonly lift: Lift, y: number) {
        const l = lift, yaw = liftYaw(l);
        this.q.setFromAxisAngle(new Vector3(0, 1, 0), yaw);
        const rot = { x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w };
        const box = (hx: number, hy: number, hz: number, cx: number, cy: number, cz: number) => {
            const off = new Vector3(cx, cy, cz);
            const w = this.at.copy(off).applyQuaternion(this.q).add(this.pos.set(l.x, y, l.z));
            const col = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(w.x, w.y, w.z).setRotation(rot).setFriction(0.9));
            this.parts.push({ col, off });
            return col;
        };
        const W = l.width / 2 + WALL, D = l.depth / 2 + WALL, H = l.height;
        // floor: out to just short of the landing doors, so there is no gap to step over
        const reach = l.depth / 2 + SHAFT_GAP - 0.02;
        const fb = { cx: 0, cy: -FLOOR / 2, cz: 0, hx: W, hy: FLOOR / 2, hz: reach };
        this.floor = box(fb.hx, fb.hy, fb.hz, fb.cx, fb.cy, fb.cz);
        this.carrier = newCarrier(this.pose(y), fb);
        addCarrier(this.floor.handle, this.carrier);
        box(W, 0.05, D, 0, H + 0.05, 0);                                   // roof
        for (const s of [-1, 1]) box(WALL / 2, H / 2, D, s * (l.width / 2 + WALL / 2), H / 2, 0);   // side walls
        const sides = doorSides(l);
        for (const side of [1, -1] as const) {
            const dz = side * (l.depth / 2 + WALL / 2);
            if (!sides.includes(side)) { box(W, H / 2, WALL / 2, 0, H / 2, dz); continue; }
            const jw = (W - l.doorWidth / 2) / 2;
            for (const s of [-1, 1]) box(jw, H / 2, WALL / 2, s * (l.doorWidth / 2 + jw), H / 2, dz);
            if (H > l.doorHeight) box(l.doorWidth / 2, (H - l.doorHeight) / 2, WALL / 2, 0, (H + l.doorHeight) / 2, dz);
            this.carDoors.push({ side, col: box(l.doorWidth / 2, l.doorHeight / 2, 0.03, 0, l.doorHeight / 2, dz) });
        }
        // the landings: a blocker in each doorway and a sill under it
        this.fixed = world.createRigidBody(R.RigidBodyDesc.fixed());
        const plane = doorPlane(l);
        l.stops.forEach((st) => {
            const at = (d: number) => toWorld(l, 0, st.side * d);
            const [bx, bz] = at(plane + 0.05);
            this.landings.push(world.createCollider(R.ColliderDesc.cuboid(l.doorWidth / 2, l.doorHeight / 2, 0.05)
                .setTranslation(bx, st.y + l.doorHeight / 2, bz).setRotation(rot), this.fixed));
            const [sx, sz] = at(plane + 0.15);
            world.createCollider(R.ColliderDesc.cuboid(l.doorWidth / 2 + 0.05, 0.1, 0.15)
                .setTranslation(sx, st.y - 0.1, sz).setRotation(rot).setFriction(0.9), this.fixed);
        });
    }

    private pose(y: number): Matrix4 {
        return this.m.compose(this.pos.set(this.lift.x, y, this.lift.z), this.q, this.one).clone();
    }

    /** Before the world steps: the car to the state's height (`dt`: the sim time this tick took), the doors' blockers. */
    update(s: LiftState, dt: number) {
        const l = this.lift;
        this.m.compose(this.pos.set(l.x, s.y, l.z), this.q, this.one);
        moveCarrier(this.carrier, this.m, dt, false);
        if (s.y !== this.lastY) {
            this.lastY = s.y;
            for (const p of this.parts) p.col.setTranslation(this.at.copy(p.off).applyQuaternion(this.q).add(this.pos));
        }
        for (const d of this.carDoors) d.col.setEnabled(!carDoorOpen(l, s, d.side));
        this.landings.forEach((c, k) => c.setEnabled(!landingOpen(l, s, k)));
    }

    dispose() {
        removeCarrier(this.floor.handle);
        for (const p of this.parts) this.world.removeCollider(p.col, false);
        this.world.removeRigidBody(this.fixed);
    }
}
