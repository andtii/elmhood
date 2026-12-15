// Moving things you can stand on or be pushed by (train cars now; lifts or ferries later).
// A carrier is a collider whose body moves rigidly each physics tick; it records where it was
// before and after the tick, so anything touching it can be moved the same way.
import { wrapAngle } from '@elmhood/protocol';
import { Matrix4, Vector3 } from 'three';

export type Carrier = {
    /** body pose before and after the latest tick (world matrices, rigid) */
    prev: Matrix4;
    curr: Matrix4;
    /** the latest tick placed a new body: no carrying, no velocity */
    teleported: boolean;
    /** the latest tick jumped with the sim clock (it snapped): riders are carried, but the jump
     *  is not a velocity (it would fling them); `motion` keeps the last real tick's */
    snapped?: boolean;
    /** rigid motion of the last ordinary tick (curr · prev⁻¹) and the sim time it took (s) */
    motion?: Matrix4;
    motionDt?: number;
    /** the collider as a box in the body's frame (centre, half extents), for pushOut */
    box?: { cx: number; cy: number; cz: number; hx: number; hy: number; hz: number };
};

/** A carrier placed at `at` this tick (no motion yet). */
export function newCarrier(at: Matrix4, box?: Carrier['box']): Carrier {
    return { prev: at.clone(), curr: at.clone(), teleported: true, snapped: false, motion: new Matrix4(), motionDt: 0, box };
}

/**
 * The carrier's body moved to `next` this tick, covering `dt` s of sim time (`snapped`: the sim
 * clock jumped). The sim clock can run a little fast or slow while it eases out drift
 * (clock.ts), so `dt` is the clock's own advance, not the physics step.
 */
export function moveCarrier(c: Carrier, next: Matrix4, dt: number, snapped: boolean) {
    c.prev.copy(c.curr);
    c.curr.copy(next);
    c.teleported = false;
    c.snapped = snapped;
    if (!snapped && dt > 0) {
        (c.motion ??= new Matrix4()).multiplyMatrices(c.curr, inv.copy(c.prev).invert());
        c.motionDt = dt;
    }
}

const inv = new Matrix4(), delta = new Matrix4(), tmp = new Vector3();
const carriers = new Map<number, Carrier>();

export function addCarrier(colliderHandle: number, c: Carrier) { carriers.set(colliderHandle, c); }
export function removeCarrier(colliderHandle: number) { carriers.delete(colliderHandle); }
export function carrierOf(colliderHandle: number): Carrier | undefined { return carriers.get(colliderHandle); }
export function isCarrier(colliderHandle: number): boolean { return carriers.has(colliderHandle); }


/** Where point `p` ends up when carried through the carrier's latest tick (written to `out`). */
export function carryPoint(c: Carrier, p: Vector3, out: Vector3): Vector3 {
    if (c.teleported) return out.copy(p);
    delta.multiplyMatrices(c.curr, inv.copy(c.prev).invert());
    return out.copy(p).applyMatrix4(delta);
}

/** Velocity (m/s) of the carrier at point `p`, from its last ordinary tick. */
export function velocityAt(c: Carrier, p: Vector3, out: Vector3): Vector3 {
    const dt = c.motionDt ?? 0;
    if (c.teleported || !c.motion || dt <= 0) return out.set(0, 0, 0);
    tmp.copy(p).applyMatrix4(c.motion);
    return out.subVectors(tmp, p).divideScalar(dt);
}

/** How much the carrier turned about the vertical axis in its latest tick (radians, in the sense of Object3D.rotation.y). */
export function yawDelta(c: Carrier): number {
    if (c.teleported) return 0;
    const a = Math.atan2(c.prev.elements[8], c.prev.elements[10]);
    const b = Math.atan2(c.curr.elements[8], c.curr.elements[10]);
    const d = b - a;
    return wrapAngle(d);
}

const local = new Vector3(), push = new Vector3(), rot = new Matrix4();
/** How far onto a box a pushed capsule may be lifted instead of sent sideways (m). */
export const STEP_ON = 0.5;

/**
 * Where an upright capsule (centre `p`, radius `r`, `half` = half the straight part) that
 * overlaps the carrier's box has to go to be clear of it, as a world displacement in `out`
 * (zero when it does not overlap). It goes out of the nearer long side, or up onto the box when
 * its feet are within STEP_ON of the top; never down (under a fast train's floor is under the
 * ground) and never ahead along the box (in front of a train is where it is going).
 * Returns the side it went: +1 / -1 (the body's local z), 2 for up, 0 for no overlap.
 */
export function pushOut(c: Carrier, p: Vector3, r: number, half: number, out: Vector3): number {
    out.set(0, 0, 0);
    const b = c.box;
    if (!b) return 0;
    local.copy(p).applyMatrix4(inv.copy(c.curr).invert());
    const dx = local.x - b.cx, dz = local.z - b.cz;
    const feet = local.y - half - r, head = local.y + half + r;
    if (Math.abs(dx) >= b.hx + r || Math.abs(dz) >= b.hz + r) return 0;
    if (feet >= b.cy + b.hy || head <= b.cy - b.hy) return 0;
    const up = b.cy + b.hy - feet;
    let side: number;
    if (up <= STEP_ON) { push.set(0, up + 0.01, 0); side = 2; }
    else {
        side = dz >= 0 ? 1 : -1;
        push.set(0, 0, side * (b.hz + r + 0.01) - dz);
    }
    // rotate the local displacement into the world (no translation)
    rot.extractRotation(c.curr);
    out.copy(push).applyMatrix4(rot);
    return side;
}
