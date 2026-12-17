// Other players in trains with an inside, drawn at their place in the train where it is now: what they
// send is the place in the car (protocol aboard.ts), so they sit still in it however fast it runs.
// Who is in a train we don't know, or in a car it hasn't got here, isn't drawn (as in a train without an inside).
import { Matrix4, Vector3 } from 'three';
import type { Aboard } from '@elmhood/protocol';
import { renderTime } from '../../physics/loop.ts';
import { serverNow } from '../../net/clock.ts';
import { around, setsOut } from '../../net/samples.ts';
import { carFrame, currentPlans, newAt } from '../carPose.ts';
import { poseAt, type Plan, type Pose } from '../plan.ts';
import { LIFT } from './plan.ts';
import { between, placeOf } from './walk.ts';

/** So long after somebody's last step (ms) they have stopped. */
const STOPPED = 120;

const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
const A = newAt(), B = newAt(), m4 = new Matrix4(), v3 = new Vector3();

type Sample = { t: number; e: { aboard?: Aboard } };
/** Where they are now, and how they move there: `speed` (m/s) and `dir` (against the way they look) in the car. */
export type Rider = { x: number; y: number; z: number; yaw: number; anim: string; speed: number; dir: number };

/** Writes a rider's place to `out`; false: not in a train's inside, as far as we can tell. `at`: the moment shown (performance.now(), as the samples' t). */
export function inTrain(samples: readonly Sample[], at: number, out: Rider): boolean {
    const last = samples[samples.length - 1]?.e.aboard;
    if (!last) return false;
    const [a, b] = around(samples, at), from = setsOut(a, b), to = b.e.aboard ?? last;
    const p: Plan | undefined = currentPlans().find((q) => q.call.id === to.t);
    if (!p || !poseAt(p, renderTime() ?? serverNow(), pose)) return false;
    const q = placeOf(p.cars, to), was = a.e.aboard && a.e.aboard.t === to.t ? placeOf(p.cars, a.e.aboard) : null;
    if (!q) return false;
    const s = between(was ?? q, q, (at - from) / Math.max(1, b.t - from));
    if (!carFrame(pose.line, pose.head, p.cars[s.car]!, m4, A, B)) return false;
    v3.set(s.x, s.y + (s.seat >= 0 ? LIFT : 0), s.z).applyMatrix4(m4);
    const e = m4.elements, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    out.x = v3.x; out.y = v3.y; out.z = v3.z;
    out.yaw = Math.atan2(-(c * e[0]! + n * e[8]!), -(c * e[2]! + n * e[10]!));
    const dx = was && was.car === q.car ? q.x - was.x : 0, dz = was && was.car === q.car ? q.z - was.z : 0;
    // (a step in a train is told at once, so nothing more for a moment after the last one is standing still)
    out.speed = s.seat >= 0 || at > b.t + STOPPED ? 0 : Math.hypot(dx, dz) / Math.max(0.03, (b.t - from) / 1000);
    out.dir = out.speed > 0.05 ? s.yaw - Math.atan2(dz, dx) : 0;
    out.anim = s.seat >= 0 ? 'sit' : out.speed > 3 ? 'run' : out.speed > 0.3 ? 'walk' : 'idle';
    return true;
}
