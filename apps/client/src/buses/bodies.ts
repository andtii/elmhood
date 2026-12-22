// A bus with an inside is solid (bodies made for the one or two buses near the player, riding.ts):
// boxes moved by pose each tick (physics/movingBoxes.ts), whose floor carries whoever stands in it; the walls, the roof, the
// cab, the front and the back keep them in, and each door's opening is filled by a blocker while
// its doors are shut. A low step in each doorway lets a player walk in from the road. Seats and
// poles aren't solid: the aisle is narrower than a player.
import { Matrix4 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { MovingBoxes } from '../physics/movingBoxes.ts';
import { frameMatrix } from '../vehicles/cabin.ts';
import { OPEN, type BusFrame } from './board.ts';
import type { BusSpec, SeatPlan } from './seats.ts';

const SLAB = 0.3;     // the floor's thickness
const WALL = 0.1;

export class BusBodies {
    private readonly boxes: MovingBoxes;
    private readonly doors: RAPIER.Collider[] = [];
    private readonly m = new Matrix4();
    private shut: boolean[];

    constructor(R: typeof RAPIER, world: RAPIER.World, spec: BusSpec, p: SeatPlan, f: BusFrame) {
        this.boxes = new MovingBoxes(R, world, frameMatrix(f, this.m));
        const box = this.boxes.box.bind(this.boxes);
        const hw = spec.width / 2, fz = -spec.len / 2, rz = spec.len / 2, mid = (fz + rz) / 2, half = spec.len / 2;
        const H = p.ceil;
        // the floor, the whole length (out to the skin, so the doorways' sills are floor too)
        this.boxes.floor(hw, SLAB / 2, half, 0, p.floor - SLAB / 2, mid);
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
        this.boxes.move(frameMatrix(f, this.m), dt, snapped);
        const shut = open < OPEN;
        this.doors.forEach((d, i) => { if (this.shut[i] !== shut) { d.setEnabled(shut); this.shut[i] = shut; } });
    }

    dispose() { this.boxes.dispose(); }
}
