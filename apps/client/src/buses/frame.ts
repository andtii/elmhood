// Where a bus stands at a moment: its middle on the road, which way it faces, how it leans uphill,
// its speed and whether it stands at a stop. The drawing (Buses.tsx), its colliders (bodies.ts)
// and whoever rides it (riding.ts) all take it from here, each at its own time, so the inside you
// stand in is where the bus is drawn.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { busGround } from './ground.ts';
import { placeBus, poseOf, schedOf, type BusPose, type Place, type Prepared } from './plan.ts';
import { going, type Going, type Wait } from './waits.ts';
import type { BusFrame } from './board.ts';
export { newFrame, toLocal, toWorld, type BusFrame } from './board.ts';

/** What fixes a bus's place besides the time: its run and how far its drawing has eased off the timetable. */
export type BusRun = { trip: number; base: number; shown: number; back: number; side: number; len: number;
    /** its waits at closed level crossings (none: []) */
    waits: readonly Wait[] };

const on: Going = { tau: 0, rate: 1 };
const pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };

/** The bus of `run` at time t (ms); false: it isn't on the road or its road isn't loaded. Where it barely moves, `out` keeps the yaw and slope it had. */
export function frameAt(p: Prepared, run: BusRun, t: number, out: BusFrame): boolean {
    going(run.waits, (t - run.base) / 1000 - run.shown, t, on);
    if (!poseOf(schedOf(p, run.trip), on.tau, pose)) return false;
    placeBus(p.lines[p.tt.trips[run.trip]!.sh]!, pose.s - run.back, run.len, run.side, at);
    const dx = at.ax - at.bx, dz = at.az - at.bz;
    const ya = busGround(at.ax, at.az, dx, dz), yb = busGround(at.bx, at.bz, dx, dz);
    if (ya == null || yb == null) return false;
    const len = Math.hypot(dx, dz);
    out.x = (at.ax + at.bx) / 2; out.z = (at.az + at.bz) / 2; out.y = (ya + yb) / 2;
    if (len > 0.01) { out.yaw = Math.atan2(-dx, -dz); out.slope = Math.atan2(ya - yb, len); }
    out.v = pose.v * on.rate; out.standing = pose.standing && pose.stop >= 0; out.stop = pose.stop; out.s = pose.s;
    return true;
}

const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), one = new Vector3(1, 1, 1), p3 = new Vector3();

/** The bus's frame as a matrix (bus frame -> world), as its group is drawn (Buses.tsx). */
export function frameMatrix(f: BusFrame, out: Matrix4): Matrix4 {
    e.set(f.slope, f.yaw, 0, 'YXZ');
    return out.compose(p3.set(f.x, f.y, f.z), q.setFromEuler(e), one);
}

