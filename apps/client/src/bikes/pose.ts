// How a bicycle stands: both wheels on the ground. Pure, tested. The models (townsfolk/company.ts)
// face -z, their wheels on the ground at the origin's height.

/** Where the wheels touch the ground, along the bicycle's own z (m). */
export const FRONT = -0.52, REAR = 0.5;
const BASE = REAR - FRONT;
/** Steeper than this it doesn't tip (rad): a wheel over an edge. */
const STEEPEST = 0.5;

/** Height of the ground at (x, z), looked for round height y; null: none there. */
export type Under = (x: number, y: number, z: number) => number | null;
/** Heights, and how far the front is up (rad, rotation.x after yaw: order 'YXZ'). */
export type Stance = { y: number; pitch: number };

/** The stance at (x, z) facing `yaw`, `y` about where its ground is (kept where none is found). */
export function stance(under: Under, x: number, y: number, z: number, yaw: number, out: Stance): Stance {
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const f = under(x + sn * FRONT, y, z + cs * FRONT), r = under(x + sn * REAR, y, z + cs * REAR);
    const yf = f ?? r ?? y, yr = r ?? f ?? y;
    const p = Math.atan2(yf - yr, BASE);
    out.pitch = p > STEEPEST ? STEEPEST : p < -STEEPEST ? -STEEPEST : p;
    out.y = yr + (yf - yr) * (REAR / BASE);
    return out;
}

/** How high the lowest point of each wheel is, in a stance: [front, rear]. */
export function wheels(s: Stance): [number, number] {
    return [s.y - Math.tan(s.pitch) * FRONT, s.y - Math.tan(s.pitch) * REAR];
}
