// Where each car of a train is at a moment: shared by the drawing (Trains.tsx) and the physics
// colliders (physics/TrainColliders.tsx), so what you see is what you bump into.
import { Matrix4, Vector3 } from 'three';
import { at, type Line } from '../world/rail/railData.ts';
import { timetable } from './timetable.ts';
import { freightCall, goneFrom, makePlans, type Plan } from './plan.ts';
import { onLine } from './line.ts';
import { rideStops } from './ride.ts';
import { drawnAt, lineGraph } from './lineGraph.ts';
import { carryOn } from './carryOn.ts';
import { serverNow } from '../net/clock.ts';
import type { TrainCall } from '@elmhood/protocol';
import type { Car } from './consist.ts';

export type At = { x: number; y: number; z: number; tx: number; tz: number; i: number };
export const newAt = (): At => ({ x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 });

let made: Plan[] = [], plans: Plan[] = [];
let version = -1, lineVersion = -1;
/** the trains nobody tells of any more, since when: they go on for a while (carryOn.ts), looked at once a second */
const gone = new Map<string, number>();
let looked = 0;

/** The plans for the current timetable (rebuilt when it changes), on the line beyond Älmhult's tracks
 *  too once this client has the line (lineGraph.ts); with those under way that the timetable has lost. */
export function currentPlans(): Plan[] {
    const t = serverNow();
    let anew = gone.size > 0 && Math.abs(t - looked) >= 1000;
    if (version !== timetable.version || lineVersion !== lineGraph.version) {
        anew = true;
        version = timetable.version; lineVersion = lineGraph.version;
        const runs = new Map(timetable.freight.map((r) => [r.id, r]));
        made = makePlans([...timetable.trains, ...timetable.freight.map(freightCall)]);
        const calls = new Map<string, Map<string, TrainCall>>(), none = new Map<string, TrainCall>();
        for (const b of timetable.others) for (const c of b.trains) {
            let m = calls.get(c.id);
            if (!m) calls.set(c.id, (m = new Map()));
            m.set(b.station, c);
        }
        for (const p of made) { p.stops = rideStops(p.call, calls.get(p.call.id) ?? none, () => true); p.calls = p.stops.map((s) => s.station); }
        const data = lineGraph.data;
        if (data) made = made.map((p) => onLine(p, data, calls.get(p.call.id) ?? none, drawnAt));
        made = made.map((p) => { const r = runs.get(p.call.id); return r ? goneFrom(p, r.off, r.on) : p; });
        console.log(`[trains] ${timetable.source} timetable: ${timetable.trains.length} calls, ${made.length} with a route`);
    }
    if (anew) { plans = carryOn(plans, made, timetable.trains, gone, t); looked = t; }
    return plans;
}

const vx = new Vector3(), vy = new Vector3(), vz = new Vector3();
const up = new Vector3(0, 1, 0);

/** A rigid frame with x along (fx, fy, fz) (reversed when `flip`), y up-ish, at (px, py, pz). */
export function basis(out: Matrix4, fx: number, fy: number, fz: number, px: number, py: number, pz: number, flip: boolean) {
    vx.set(fx, fy, fz).normalize();
    if (flip) vx.negate();
    vz.crossVectors(vx, up).normalize();
    vy.crossVectors(vz, vx).normalize();
    out.makeBasis(vx, vy, vz).setPosition(px, py, pz);
    return out;
}

/**
 * The car's frame (x forward, y up from the top of rail, z across; its origin in the car's middle)
 * when the train's head is at `head` metres along `l`, written to `out`; the two points of the line
 * it hangs on in A and B, the one ahead first (at s1, s2). A car needn't hang by points as far from
 * its middle: an articulated one hangs on its own bogie and on the one under its joint. Returns
 * null when the car is off the line.
 */
export function carFrame(l: Line, head: number, car: Car, out: Matrix4, A: At, B: At): { s1: number; s2: number } | null {
    const sc = head - car.offset - car.len / 2;
    if (sc + car.len / 2 < 0 || sc - car.len / 2 > l.len) return null;
    const s1 = sc + (car.flip ? -car.rear : car.front), s2 = sc + (car.flip ? -car.front : car.rear);
    at(l, s1, A, A.i); at(l, s2, B, 0);
    const f = (s1 - sc) / (s1 - s2);
    basis(out, A.x - B.x, A.y - B.y, A.z - B.z, A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, A.z + (B.z - A.z) * f, car.flip);
    return { s1, s2 };
}

/** How far a point is from the wall of a car of this length whose frame is `m`: 0 in it (m, level with the ground). */
export function besideCar(m: Matrix4, p: { x: number; y: number; z: number }, len: number): number {
    const e = m.elements, x = p.x - e[12]!, y = p.y - e[13]!, z = p.z - e[14]!;
    const along = Math.abs(x * e[0]! + y * e[1]! + z * e[2]!) - len / 2, out = Math.abs(x * e[8]! + y * e[9]! + z * e[10]!) - 1.5;
    return Math.hypot(Math.max(along, 0), Math.max(out, 0));
}

/** How a bogie turns under the car whose frame is `m`, where the line runs along (tx, tz) (radians, about y). */
export function bogieTurn(m: Matrix4, tx: number, tz: number, flip: boolean): number {
    const e = m.elements, k = flip ? -1 : 1;
    return Math.atan2(-k * (tx * e[8]! + tz * e[10]!), k * (tx * e[0]! + tz * e[2]!));
}
