// A vehicle people ride in, standing, walking about and sitting (a bus, a boat): its frame in the world and what is
// inside it. Pure, tested in cabin.test.ts and through the buses (buses/board.test.ts).
// Its frame: x to the right, y up from what it stands on (a road, the water), -z forward.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

export type CabinFrame = {
    x: number; y: number; z: number;   // its middle
    yaw: number;                       // rotation.y: the front (-z) points along (-sin, -cos)
    roll?: number;                    // rotation.z: positive in a left turn
    slope: number;                     // rotation.x: up the hill
};
export type P3 = { x: number; y: number; z: number };

/** A point in the vehicle's frame -> world. */
export function toWorld(f: CabinFrame, x: number, y: number, z: number, out: P3) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), cp = Math.cos(f.slope), sp = Math.sin(f.slope);
    // YXZ: roll, then pitch, then yaw.
    if (f.roll) {
        const cr = Math.cos(f.roll), sr = Math.sin(f.roll), x0 = x;
        x = x0 * cr - y * sr; y = x0 * sr + y * cr;
    }
    const y1 = y * cp - z * sp, z1 = y * sp + z * cp;
    out.x = f.x + x * c + z1 * s; out.y = f.y + y1; out.z = f.z - x * s + z1 * c;
    return out;
}

/** A world point -> the vehicle's frame (the inverse of toWorld). */
export function toLocal(f: CabinFrame, x: number, y: number, z: number, out: P3) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), cp = Math.cos(f.slope), sp = Math.sin(f.slope);
    const dx = x - f.x, dy = y - f.y, dz = z - f.z;
    const lx = dx * c - dz * s, z1 = dx * s + dz * c;
    out.x = lx; out.y = dy * cp + z1 * sp; out.z = -dy * sp + z1 * cp;
    if (f.roll) {
        const cr = Math.cos(f.roll), sr = Math.sin(f.roll);
        out.x = lx * cr + out.y * sr; out.y = -lx * sr + out.y * cr;
    }
    return out;
}

const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), one = new Vector3(1, 1, 1), p3 = new Vector3();
/** The frame as a matrix (the vehicle's frame -> world), as its group is drawn. */
export function frameMatrix(f: CabinFrame, out: Matrix4): Matrix4 {
    e.set(f.slope, f.yaw, f.roll ?? 0, 'YXZ');
    return out.compose(p3.set(f.x, f.y, f.z), q.setFromEuler(e), one);
}

/** The room in it (m, its frame): the floor's and the ceiling's height, |x| of the walls' inner faces, z of its inner ends. */
export type Cabin = { floor: number; ceil: number; wall: number; front: number; rear: number };

/** Is a player's feet at `l` (its frame) inside? */
export function inside(p: Cabin, l: P3): boolean {
    return Math.abs(l.x) < p.wall + 0.05 && l.z > p.front - 0.1 && l.z < p.rear + 0.1 && l.y > p.floor - 0.35 && l.y < p.ceil;
}

/** `p` (its frame) on its floor, clear of its walls: put back against one that leans, a body has no floor under it, and would be put back there for ever. */
export function clearOf({ wall, floor, front, rear }: Cabin, p: P3): P3 {
    const x = wall - 0.45;
    return { x: Math.max(-x, Math.min(x, p.x)), y: floor, z: Math.max(front + 0.4, Math.min(rear - 0.4, p.z)) };
}

/** A seat: its middle across (x), the front edge of its cushion (z), the floor it stands on (y); `fold`: folded away, nobody's. */
export type CabinSeat = P3 & { fold?: boolean };
/** Within this of a seat (m) one may sit down on it. */
export const SEAT_REACH = 1.2;
/** The free seat nearest `l`, within reach (its index), or -1. `taken`: who sits there already. */
export function seatNear(p: { seats: readonly CabinSeat[] }, l: P3, taken: Pick<ReadonlySet<number>, 'has'>): number {
    let best = -1, d = SEAT_REACH;
    p.seats.forEach((st, i) => {
        if (st.fold || taken.has(i) || Math.abs(l.y - st.y) > 0.7) return;
        const e = Math.hypot(l.x - st.x, l.z - (st.z + 0.25));
        if (e < d) { d = e; best = i; }
    });
    return best;
}

/**
 * How far along the way from the player's head (`from`, its frame, inside) to the camera (`to`) it
 * may go and stay inside, 0..1: so the third-person camera never looks through a wall.
 */
export function camInside(p: Cabin, from: P3, to: P3, margin = 0.15): number {
    const lo = [-p.wall + margin, p.floor + 0.25, p.front + 0.3], hi = [p.wall - margin, p.ceil - margin, p.rear - margin];
    const a = [from.x, from.y, from.z], d = [to.x - from.x, to.y - from.y, to.z - from.z];
    let t = 1;
    for (let k = 0; k < 3; k++) {
        const s = Math.max(lo[k]!, Math.min(hi[k]!, a[k]!));
        if (d[k]! > 1e-9) t = Math.min(t, (hi[k]! - s) / d[k]!);
        else if (d[k]! < -1e-9) t = Math.min(t, (lo[k]! - s) / d[k]!);
    }
    return Math.max(0, Math.min(1, t));
}

/** Nearer than this to the head (m), the camera would see into the rider's own figure: it is hidden then. */
export const CAM_NEAR = 0.8;
/** `camInside`, and whether the camera then stands so near the head (`from`) that the rider's own figure must be hidden. */
export function camPull(p: Cabin, from: P3, to: P3): { k: number; near: boolean } {
    const k = camInside(p, from, to), len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    return { k, near: k * len < CAM_NEAR };
}
