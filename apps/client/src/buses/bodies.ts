// A bus with an inside is solid (bodies made for the one or two buses near the player, riding.ts):
// colliders without a body, moved by pose each tick as a lift's are (lift/bodies.ts). Its floor is
// a carrier (physics/carriers.ts), so whoever stands in it rides along; the walls, the roof, the
// cab, the front and the back keep them in, and each door's opening is filled by a blocker while
// its doors are shut. A low step in each doorway lets a player walk in from the road. Seats and
// poles aren't solid: the aisle is narrower than a player.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { addCarrier, moveCarrier, newCarrier, removeCarrier, type Carrier } from '../physics/carriers.ts';
import { OPEN, type BusFrame } from './board.ts';
import type { BusSpec, SeatPlan } from './seats.ts';
import { frameMatrix } from './frame.ts';

type R = typeof RAPIER;
const SLAB = 0.3;     // the floor's thickness
const WALL = 0.1;

export class BusBodies {
    readonly floor: RAPIER.Collider;
    readonly carrier: Carrier;
    private readonly parts: { col: RAPIER.Collider; off: Vector3 }[] = [];
    private readonly doors: RAPIER.Collider[] = [];
    private readonly m = new Matrix4();
    private readonly q = new Quaternion();
    private readonly at = new Vector3();
    private readonly pos = new Vector3();
    private readonly scl = new Vector3();
    private shut: boolean[];

    constructor(R: R, private readonly world: RAPIER.World, spec: BusSpec, p: SeatPlan, f: BusFrame) {
        frameMatrix(f, this.m).decompose(this.pos, this.q, this.scl);
        const box = (hx: number, hy: number, hz: number, cx: number, cy: number, cz: number) => {
            const off = new Vector3(cx, cy, cz);
            const w = this.at.copy(off).applyQuaternion(this.q).add(this.pos);
            const col = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(w.x, w.y, w.z)
                .setRotation({ x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w }).setFriction(0.9));
            this.parts.push({ col, off });
            return col;
        };
        const hw = spec.width / 2, fz = -spec.len / 2, rz = spec.len / 2, mid = (fz + rz) / 2, half = spec.len / 2;
        const H = p.ceil;
        // the floor, the whole length (out to the skin, so the doorways' sills are floor too)
        const fb = { cx: 0, cy: p.floor - SLAB / 2, cz: mid, hx: hw, hy: SLAB / 2, hz: half };
        this.floor = box(fb.hx, fb.hy, fb.hz, fb.cx, fb.cy, fb.cz);
        this.carrier = newCarrier(this.m, fb);
        addCarrier(this.floor.handle, this.carrier);
        // the podium at the back
        box(p.wall, p.podium / 2, (p.rear - p.bench + 0.08) / 2, 0, p.floor + p.podium / 2, (p.bench - 0.08 + p.rear) / 2);
        // the roof, the front (dashboard and windscreen) and the back
        box(hw, WALL / 2, half, 0, H + WALL / 2, mid);
        box(hw, (H - p.floor) / 2, (p.front + 0.5 - fz) / 2, 0, (H + p.floor) / 2, (fz + p.front + 0.5) / 2);
        box(hw, (H - p.floor) / 2, WALL / 2, 0, (H + p.floor) / 2, p.rear + WALL / 2);
        // the driver's cab, behind its partition
        box((p.wall - 0.3) / 2, (H - p.floor) / 2, (p.cab - p.front) / 2, -(p.wall + 0.3) / 2, (H + p.floor) / 2, (p.cab + p.front) / 2);
        // the left side, whole
        box(WALL / 2, H / 2, half, -(p.wall + WALL / 2), H / 2, mid);
        // the right side between the doors; the doors' blockers; a step under each doorway
        let z = fz;
        for (const [a, b] of spec.doors) {
            if (a > z) box(WALL / 2, H / 2, (a - z) / 2, p.wall + WALL / 2, H / 2, (a + z) / 2);
            this.doors.push(box(WALL / 2, (H - p.floor) / 2, (b - a) / 2, hw - WALL / 2, (H + p.floor) / 2, (a + b) / 2));
            box(0.2, p.floor / 4, (b - a) / 2, hw + 0.2, p.floor / 4, (a + b) / 2);
            z = b;
        }
        box(WALL / 2, H / 2, (rz - z) / 2, p.wall + WALL / 2, H / 2, (rz + z) / 2);
        this.shut = this.doors.map(() => true);
    }

    /** Puts the bus where `f` says for this tick (`dt` s since the last; `snapped`: the clock jumped), its doors `open` 0..1. */
    update(f: BusFrame, open: number, dt: number, snapped: boolean) {
        frameMatrix(f, this.m).decompose(this.pos, this.q, this.scl);
        moveCarrier(this.carrier, this.m, dt, snapped);
        const rot = { x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w };
        for (const { col, off } of this.parts) {
            const w = this.at.copy(off).applyQuaternion(this.q).add(this.pos);
            col.setTranslation({ x: w.x, y: w.y, z: w.z });
            col.setRotation(rot);
        }
        const shut = open < OPEN;
        this.doors.forEach((d, i) => { if (this.shut[i] !== shut) { d.setEnabled(shut); this.shut[i] = shut; } });
    }

    dispose() {
        removeCarrier(this.floor.handle);
        for (const { col } of this.parts) this.world.removeCollider(col, false);
        this.parts.length = 0;
    }
}
