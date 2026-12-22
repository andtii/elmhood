// Riding a quarterpipe: up its curve as far as the speed carries, out over the coping into the air
// and back in, or dropping in from its deck. The curve is exact (park.ts), so this moves the rider
// along it itself rather than leaving it to the character controller, which can't ride a wall.
// Pure, tested.
import { wrapAngle } from '@elmhood/protocol';
import { onCurve, quarterArc, quarterDepth, quarterTop, quarterLocal, quarterWorld, ahead, right, type Quarter } from './park.ts';

export type OnQuarter = {
    q: Quarter; side: number;
    /** along the curve from its foot (m), and the speed along it (+: up) */
    s: number; vs: number;
    /** across it from its middle (m, +: right), and the speed so */
    v: number; vl: number;
    /** out over the coping: how high above it (m), and the speed up */
    air: boolean; ay: number; avy: number;
};

/** Friction along the curve (m/s²); how hard A/D carve across it (m/s²). */
const DRAG = 0.35, CARVE = 3.5;

/**
 * Onto a quarter at feet (x, y, z) moving (vx, vz), the slab at `floor`: up from its foot, or in
 * from its deck over the coping (a drop-in). Null: not so.
 */
export function enterQuarter(q: Quarter, x: number, y: number, z: number, vx: number, vz: number, floor: number): OnQuarter | null {
    const { u, v } = quarterLocal(q, x, z);
    if (Math.abs(v) > q.w / 2 - 0.1) return null;
    const f = ahead(q.yaw), r = right(q.yaw);
    const inward = -(vx * f.x + vz * f.z), across = vx * r.x + vz * r.z, d = quarterDepth(q);
    if (u > -0.3 && u < 0.35 && Math.abs(y - floor) < 0.3 && inward > 1) {
        return { q, side: v < 0 ? -1 : 1, s: Math.max(0, u), vs: inward, v, vl: across, air: false, ay: 0, avy: 0 };
    }
    if (u > d - 0.05 && u < d + 0.45 && Math.abs(y - floor - q.h) < 0.3 && inward < -0.8) {
        return { q, side: v < 0 ? -1 : 1, s: quarterArc(q), vs: inward, v, vl: across, air: false, ay: 0, avy: 0 };
    }
    return null;
}

/** One step: `steer` -1..1 carves across. 'out': rolled off its foot; 'off': over its side. */
export function stepQuarter(o: OnQuarter, steer: number, dt: number, g: number): 'on' | 'out' | 'off' {
    const q = o.q, arc = quarterArc(q);
    // v runs to the right as seen facing out of the ramp. The rider's
    // right points the other way on the climb. Above the lip the same
    // control spins the rider, never the line of travel.
    steer = o.air ? 0 : o.vs > 0 ? -steer : steer;
    o.vl += steer * CARVE * dt;
    o.vl *= 1 - 0.4 * dt;
    o.v += o.vl * dt;
    // A diagonal entry carries along the coping. Without an outward carve,
    // bleed that drift near the end instead of ejecting a spinning rider.
    const edge = q.w / 2 - .1;
    if (Math.abs(o.v) > edge && steer * o.v <= .14) {
        o.v = Math.sign(o.v) * edge;
        if (o.vl * o.v > 0) o.vl = 0;
    }
    if (Math.abs(o.v) > q.w / 2 + .15) return 'off';
    if (o.air) {
        o.avy -= g * dt;
        o.ay += o.avy * dt;
        if (o.ay <= 0 && o.avy < 0) { o.air = false; o.ay = 0; o.s = arc; o.vs = o.avy; }
        return 'on';
    }
    const { angle } = onCurve(q, o.s);
    o.vs -= (g * Math.sin(angle) + DRAG * Math.sign(o.vs)) * dt;
    o.s += o.vs * dt;
    if (o.s >= arc && o.vs > 0) {
        // Pump at the lip. At park cruise this gives about 1.5 s above the coping.
        o.air = true; o.ay = 0; o.s = arc;
        o.avy = Math.min(13, o.vs * 1.45);
        return 'on';
    }
    if (o.s <= 0 && o.vs < 0) { o.s = 0; return 'out'; }
    return 'on';
}

/** Where the feet are (above the slab at `floor`), how far the board is tipped up (rad), which way
 *  the rider faces (yaw: up the curve while going up, out of it while coming down). */
export function quarterPose(o: OnQuarter, floor: number): { x: number; y: number; z: number; tip: number; yaw: number } {
    const q = o.q;
    // above the coping the rider stands up as they slow: upright at the top of the air, where they turn
    const c = o.air ? { u: quarterDepth(q), y: q.h, angle: quarterTop(q) * Math.min(1, Math.abs(o.avy) / 3) } : onCurve(q, o.s);
    const w = quarterWorld(q, c.u, o.v);
    const up = o.air ? o.avy : o.vs;
    // the face's way into the curve is -ahead; out of it is ahead
    const yaw = up >= 0 ? q.yaw + Math.PI : q.yaw;
    return { x: w.x, y: floor + c.y + (o.air ? o.ay : 0), z: w.z, tip: c.angle, yaw: wrapAngle(yaw) };
}

/** Rolling out at its foot: the world velocity (out of the curve, and across). */
export function rollOut(o: OnQuarter): { vx: number; vz: number } {
    const f = ahead(o.q.yaw), r = right(o.q.yaw), out = Math.abs(o.vs);
    return { vx: f.x * out + r.x * o.vl, vz: f.z * out + r.z * o.vl };
}

/** Arc round the rider during hang time instead of whipping round at the apex. */
export function quarterView(o: OnQuarter, lead = false) {
    // Look along the coping towards its centre before the apex. Pick the side
    // on entry so crossing the middle cannot reverse the camera mid-flight.
    const up = Math.min(1, Math.max(0, .5 + (lead ? (o.avy - 5.2) / 21 : o.avy / 18)));
    return o.q.yaw + o.side * Math.PI * up * up * (3 - 2 * up);
}
