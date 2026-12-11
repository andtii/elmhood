// The lift in Vattentornet, up from the door at its foot to the roof and down again. The ride is a
// view, like a glass lift's: the doors shut (the screen fades), the camera rises along the outside
// of the shaft looking out over the town and round towards the roof's rack, and the doors open
// at the top. Pure, tested.
import { DOOR_AT, LIFT_R, ROOF, RACK, TOWER, outwards, round } from './site.ts';

/** Seconds: the whole ride, and each fade (doors shutting, the view coming and going, doors opening). */
export const LIFT = { time: 9, fade: 0.45 };

/** One ride: `up` or down, `t` s since the button. */
export type LiftRide = { up: boolean; t: number };

/** The view at a moment of the ride. `ride`: the camera is the lift's; `black`: 0..1 how dark the
 *  screen is; `p`: 0..1 how far up the cabin is; `there`: the player has been moved to the end. */
export type LiftView = { ride: boolean; black: number; p: number; there: boolean };

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function liftView(r: LiftRide, out: LiftView): LiftView {
    const { time: T, fade: F } = LIFT, t = r.t;
    out.ride = t >= F && t < T - F;
    out.there = t >= T - F;
    const k = ease((t - 2 * F) / (T - 4 * F));
    out.p = r.up ? k : 1 - k;
    out.black = t < F ? t / F                     // doors shut
        : t < 2 * F ? 1 - (t - F) / F             // the shaft comes into view
        : t < T - 2 * F ? 0
        : t < T - F ? (t - (T - 2 * F)) / F       // dark again at the top
        : t < T ? 1 - (t - (T - F)) / F           // doors open where you are
        : 0;
    return out;
}

export const liftDone = (r: LiftRide) => r.t >= LIFT.time;

/** The lift's camera at `p` of the way up: outside the shaft, turning from the door's side
 *  towards the rack's, looking out and a little down. */
export function liftCamera(p: number, out: { x: number; y: number; z: number; yaw: number; pitch: number }) {
    const at = DOOR_AT + (RACK.at - DOOR_AT) * p;
    const o = round(LIFT_R, at);
    out.x = o.x; out.z = o.z;
    out.y = TOWER.y + 1.7 + (ROOF + 1.2 - 1.7) * p;
    out.yaw = outwards(at) + 0.35;
    out.pitch = -0.08 - 0.22 * p;
    return out;
}
