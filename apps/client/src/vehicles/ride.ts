// How a vehicle's wheels turn and its body moves on its springs: the nose dips when it brakes and
// lifts when it pulls away, it leans out of a turn, and it bobs over what the road does. All from
// where the vehicle is, its speed and the road's height, which every client has the same of, so
// nothing is sent and everybody sees much the same. Pure; a `Ride` is kept per vehicle and reused.

export type Ride = {
    /** wheels: how far round (radians), steering (positive: left) */
    spin: number; steer: number;
    /** the body: up (m), nose up, right side up (radians) */
    up: number; pitch: number; roll: number;
    /** what was, for the next step */
    x: number; z: number; yaw: number; v: number; y: number; slope: number; t: number;
    vUp: number; vPitch: number; vRoll: number; vY: number; vSlope: number; side: number;
    fresh: boolean;
};

export const newRide = (): Ride => ({ spin: 0, steer: 0, up: 0, pitch: 0, roll: 0, x: 0, z: 0, yaw: 0, v: 0, y: 0, slope: 0, t: 0, vUp: 0, vPitch: 0, vRoll: 0, vY: 0, vSlope: 0, side: 0, fresh: true });

export type Springs = {
    /** metres between the axles, the wheels' radius */
    base: number; r: number;
    /** radians the body tilts per m/s² along and across */
    dip: number; lean: number;
    /** how fast it swings (rad/s) and how soon that dies out (1: no swing at all) */
    swing: number; damping: number;
};
export const CAR: Springs = { base: 2.7, r: 0.32, dip: 0.011, lean: 0.016, swing: 8, damping: 0.3 };
export const BUS: Springs = { base: 5.9, r: 0.5, dip: 0.007, lean: 0.014, swing: 5, damping: 0.22 };

const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
/** An angle in -π..π. */
const turn = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** The steps of the springs are at most this long (s). */
const STEP = 1 / 60;

/**
 * The vehicle is now (time `t`, ms) at (x, z) heading `yaw` (0: north, positive to the left) at `v`
 * m/s, the road under it `y` high and rising by `slope` (radians). `kneel` (radians): how far its
 * right side is let down.
 */
export function ride(r: Ride, k: Springs, t: number, x: number, z: number, yaw: number, v: number, y: number, slope: number, kneel = 0) {
    const dt = (t - r.t) / 1000;
    const dx = x - r.x, dz = z - r.z, dyaw = turn(yaw - r.yaw);
    const along = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    if (r.fresh || dt < 0 || dt > 0.5 || dx * dx + dz * dz > 64) {
        // new here, or it has jumped
        r.fresh = false;
        r.x = x; r.z = z; r.yaw = yaw; r.v = v; r.y = y; r.slope = slope; r.t = t;
        r.steer = r.up = r.pitch = r.vUp = r.vPitch = r.vRoll = r.vY = r.vSlope = r.side = 0;
        r.roll = kneel;
        return;
    }
    if (dt < 0.002) return;   // the same moment again
    r.spin = turn(r.spin + along / k.r);
    if (Math.abs(along) > 0.02) r.steer += (clamp(Math.atan(k.base * dyaw / along) * 1.3, 0.55) - r.steer) * (1 - Math.exp(-7 * dt));
    // what pulls at the body: along, across (eased: a street's bends are drawn with corners)
    const a = clamp((v - r.v) / dt, 5);
    r.side += (clamp(v * dyaw / dt, 5) - r.side) * (1 - Math.exp(-5 * dt));
    // the road's rise and slope change: the body doesn't quite follow
    const vy = (y - r.y) / dt, vs = (slope - r.slope) / dt;
    r.vUp -= clamp(vy - r.vY, 0.5) * 0.7;
    r.vPitch -= clamp(vs - r.vSlope, 0.35) * 0.7;
    r.x = x; r.z = z; r.yaw = yaw; r.v = v; r.y = y; r.slope = slope; r.t = t; r.vY = vy; r.vSlope = vs;
    const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n, w2 = k.swing * k.swing, c = 2 * k.damping * k.swing;
    for (let i = 0; i < n; i++) {
        r.vUp += (-w2 * r.up - c * r.vUp) * h;
        r.up += r.vUp * h;
        r.vPitch += (w2 * (a * k.dip - r.pitch) - c * r.vPitch) * h;
        r.pitch += r.vPitch * h;
        r.vRoll += (w2 * (kneel - r.side * k.lean - r.roll) - c * r.vRoll) * h;
        r.roll += r.vRoll * h;
    }
    r.up = clamp(r.up, 0.07); r.pitch = clamp(r.pitch, 0.06); r.roll = clamp(r.roll, 0.08);
}
