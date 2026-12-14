// The camera outside the bus or the train the local player sits in: V, the gamepad's Y or "Utsikt"
// (seats/SeatPrompt.tsx) from one's own seat, and back; standing up or getting off ends it. In a train
// without an inside it is the only view. The mouse, a finger, A and D turn it all round, the wheel or two
// fingers zoom. It is never in a house, under the ground or a deck: what is in the way pulls it in
// (the physics' own walls and ground; trunks, lamps and fences it passes). The sums are orbit.ts's.
import type { PerspectiveCamera, Vector3 } from 'three';
import { sim } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { heightAt } from '../world/terrain.ts';
import { thinColliders } from '../world/ground/groundRay.ts';
import { liveBuses } from '../buses/Buses.tsx';
import { ride as busRide } from '../buses/riding.ts';
import { onTrain, trainRide } from '../trains/riding.ts';
import { away, DIST, follow, OFF_GROUND, OVER, reach, rise, ROOF, SOON, start, turn, zoom, type Kind, type Orbit, type P3 } from './orbit.ts';
import { asked, eye, rideView } from './state.ts';

/** Rapier's QueryFilterFlags: only what never moves, and no sensors (so neither trains nor cars). */
const FIXED = 2 | 4 | 8;
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 } };
const blocks = (c: { handle: number }) => !thinColliders.has(c.handle);

let orbit: Orbit | null = null;
/** How far ahead of the rider a bus's middle is (m): the camera turns round that, not round their seat. */
let ahead = 0;
/** Where the point it turns round was the last frame, and how fast that moves (m/s, smoothed). */
const was: P3 = { x: 0, y: 0, z: 0 }, vel: P3 = { x: 0, y: 0, z: 0 }, next: P3 = { x: 0, y: 0, z: 0 };
const UP: P3 = { x: 0, y: 1, z: 0 };
const dir: P3 = { x: 0, y: 0, z: 0 };

/** How far one gets from `from` along `d` before something stands there, up to `max` m. */
function freeWay(from: P3, d: P3, max: number): number {
    if (!sim.world) return Infinity;
    Object.assign(ray.origin, from); Object.assign(ray.dir, d);
    const hit = sim.world.castRay(ray as never, max, true, FIXED, GROUND_QUERY_GROUPS, undefined, undefined, blocks as never);
    return hit ? hit.timeOfImpact : Infinity;
}

/** What one sits in, if it can be seen from outside, and whether that is the only view of it. */
function seatedIn(): { kind: Kind; yaw: number; only: boolean; mid?: { x: number; z: number } } | null {
    if (onTrain()) {
        const inside = trainRide.spot;
        return inside && inside.seat < 0 ? null : { kind: 'train', yaw: trainRide.yaw, only: !inside };
    }
    const bus = busRide.seat >= 0 ? liveBuses.get(busRide.key) : undefined;
    return bus ? { kind: 'bus', yaw: bus.frame.yaw, only: false, mid: bus.frame } : null;
}

/** V, the gamepad's Y, the button: out, or back to one's own eyes. False: it means nothing here. */
export function rideViewPress(): boolean {
    const s = seatedIn();
    if (!s) return false;
    if (s.only) return true;
    rideView.on = !rideView.on;
    orbit = null;
    return true;
}

/** The mouse or a finger turned the camera (rad: `side` as a yaw, `up` as a pitch). False while the view is off: then the player turns. */
export function rideTurn(side: number, up: number): boolean {
    if (!rideView.on) return false;
    if (orbit) turn(orbit, side, -up);
    return true;
}

/** Before the frame's input: the view ends when one stands up or gets off. */
export function rideViewTick() {
    const s = seatedIn(), can = !!s && !s.only;
    if (rideView.can !== can) rideView.can = can;
    const on = !!s && (s.only || rideView.on);
    if (rideView.on !== on) { rideView.on = on; orbit = null; }
    if (!on) asked.zoom = 1;
}

/** The camera outside, with the rider's feet at `at`. False while the view is off. */
export function rideCam(cam: PerspectiveCamera, at: Vector3, dt: number): boolean {
    const s = rideView.on ? seatedIn() : null;
    if (!s) return false;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    if (!orbit) {
        orbit = start(s.kind, s.yaw, cam.aspect);
        ahead = s.mid ? (s.mid.x - at.x) * fx + (s.mid.z - at.z) * fz : 0;
    }
    const o = orbit, fresh = o.now === DIST[s.kind].min && !o.lift;
    zoom(o, s.kind, asked.zoom); asked.zoom = 1;
    follow(o, s.yaw, dt);
    // the point it turns round, under whatever is over the roof
    const roof = ROOF[s.kind], from = { x: at.x + fx * ahead, y: at.y + roof, z: at.z + fz * ahead };
    o.over += (Math.min(OVER[s.kind], roof + Math.max(0, freeWay(from, UP, 4) - 0.4)) - o.over) * Math.min(1, dt * 4);
    from.y += o.over - roof;
    // where it is going, to rise over a house before it comes
    for (const k of ['x', 'y', 'z'] as const) {
        const v = fresh || dt <= 0 ? 0 : (from[k] - was[k]) / dt;
        vel[k] = fresh || Math.abs(v) > 90 ? 0 : vel[k] + (v - vel[k]) * Math.min(1, dt * 4);
        was[k] = from[k]; next[k] = from[k] + vel[k] * SOON;
    }
    const far = o.dist + 1;
    rise(o, (up) => { away(o, dir, up); return freeWay(from, dir, far) === Infinity && freeWay(next, dir, far) === Infinity; }, dt);
    away(o, dir);
    const out = { x: from.x + dir.x * o.now, y: from.y + dir.y * o.now, z: from.z + dir.z * o.now };
    const d = reach(o, freeWay(from, dir, o.dist + 1), freeWay(out, UP, 80) === Infinity, dt);
    cam.position.set(from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d);
    const g = heightAt(cam.position.x, cam.position.z);
    if (g != null && cam.position.y < g + OFF_GROUND) cam.position.y = g + OFF_GROUND;
    cam.lookAt(from.x, from.y - 1, from.z);
    eye.x = cam.position.x; eye.y = cam.position.y; eye.z = cam.position.z;
    return true;
}

/** For the probe and the checks. */
export const rideViewProbe = () => ({ can: rideView.can, on: rideView.on, eye: { ...eye }, orbit: orbit && { ...orbit } });
