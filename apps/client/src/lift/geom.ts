// Where a point is relative to a lift (pure): in the car, in a doorway, in front of a landing door.
// A lift's own frame: `a` along `right` (across the door walls), `d` along `front`, both from the
// middle of the car's floor. right = (front.z, -front.x), so the frame turns like an Object3D
// whose rotation.y is `liftYaw`: local x is right, local z is front.
import { SHAFT_GAP, type Lift } from './types.ts';

/** Thickness of the car's walls (m). */
export const WALL = 0.05;
/** How far in front of a landing door the player calls the car (m), and how far to either side. */
export const CALL_REACH = 2.5, CALL_SIDE = 1.4;
/** How far above or below a stop's floor the player still counts as at that stop (m). */
export const AT_STOP = 1.2;

export type Local = { a: number; d: number };

export function liftYaw(l: Lift): number { return Math.atan2(l.front[0], l.front[1]); }
export function rightOf(l: Lift): [number, number] { return [l.front[1], -l.front[0]]; }

/** World x, z to the lift's frame. */
export function toLocal(l: Lift, x: number, z: number, out: Local = { a: 0, d: 0 }): Local {
    const dx = x - l.x, dz = z - l.z, [rx, rz] = rightOf(l);
    out.a = dx * rx + dz * rz;
    out.d = dx * l.front[0] + dz * l.front[1];
    return out;
}

/** The lift's frame to world x, z. */
export function toWorld(l: Lift, a: number, d: number): [number, number] {
    const [rx, rz] = rightOf(l);
    return [l.x + rx * a + l.front[0] * d, l.z + rz * a + l.front[1] * d];
}

/** From the car's middle to the plane of the landing doors (the shaft wall's inner face). */
export function doorPlane(l: Lift): number { return l.depth / 2 + SHAFT_GAP; }

/** Feet at (x, y, z) stand in the car whose floor is at `carY` (anywhere over its floor). */
export function inCar(l: Lift, carY: number, x: number, y: number, z: number): boolean {
    if (y < carY - 0.4 || y > carY + 1.2) return false;
    const p = toLocal(l, x, z, tmp);
    return Math.abs(p.a) < l.width / 2 && Math.abs(p.d) < l.depth / 2;
}

/** Feet at (x, y, z) are in the doorway on `side` at floor height `y0`: where shutting doors would
 *  meet them (a body 0.3 m round, so not someone standing against the inside of the door wall). */
export function inDoorway(l: Lift, side: 1 | -1, y0: number, x: number, y: number, z: number): boolean {
    if (Math.abs(y - y0) > AT_STOP) return false;
    const p = toLocal(l, x, z, tmp), d = p.d * side;
    return Math.abs(p.a) < l.doorWidth / 2 + 0.25 && d > l.depth / 2 - 0.32 && d < doorPlane(l) + 0.45;
}

/** Feet at (x, y, z) stand in front of the landing door of `stop`: they call the car there. */
export function calling(l: Lift, stop: number, x: number, y: number, z: number): boolean {
    const s = l.stops[stop];
    if (!s || Math.abs(y - s.y) > AT_STOP) return false;
    const p = toLocal(l, x, z, tmp), d = p.d * s.side, plane = doorPlane(l);
    return Math.abs(p.a) < Math.max(CALL_SIDE, l.doorWidth / 2 + 0.5) && d > plane - 0.05 && d < plane + CALL_REACH;
}

/** Feet at (x, z) are inside the shaft's footprint (in plan). */
export function inShaft(l: Lift, x: number, z: number): boolean {
    const p = toLocal(l, x, z, tmp);
    return Math.abs(p.a) < l.width / 2 + SHAFT_GAP && Math.abs(p.d) < l.depth / 2 + SHAFT_GAP;
}

const tmp: Local = { a: 0, d: 0 };
