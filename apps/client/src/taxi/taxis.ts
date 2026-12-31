// Every taxi there is now, and where: in its bay, left somewhere, or with whoever drives it. Who has
// which is the bicycles' list (bikes/store.ts); a driven one is where its driver is, so nothing more is
// sent. Read by the drawing (traffic/Cars.tsx), the bodies (TaxiBodies.tsx) and the sounds.
import { FARE_ANIM, atWheel } from '@elmhood/protocol';
import type { PlayerBody } from '../physics/playerBody.ts';
import { onWheels } from './car.ts';
import { underOnPath } from '../bikes/wheelGround.ts';
import { alongs, away, bikes, riders } from '../bikes/store.ts';
import { poseAt, remotes } from '../net/net.ts';
import { sameWorld } from '../adventure/wear.ts';
import { heightAt } from '../world/terrain.ts';
import { BAYS } from './rank.ts';
import { TRUCK_BAYS } from '../monster/depot.ts';
import { TRUCK } from '../monster/truck.ts';
import { TAXI, type CarSpec } from './car.ts';
import { toWorld, type CabinFrame } from '../vehicles/cabin.ts';

/** What a car of ours is: a taxi from the rank, or a monster truck from its track (monster/). */
export type CarKind = 'taxi' | 'monster';
export const SPECS: Record<CarKind, CarSpec> = { taxi: TAXI, monster: TRUCK };
/** Every car one can take, where it stands when nobody has it. */
const ALL = [...BAYS.map((b) => ({ ...b, kind: 'taxi' as CarKind })), ...TRUCK_BAYS.map((b) => ({ ...b, kind: 'monster' as CarKind }))];

/** `v` m/s forward; `driven`: somebody is in it. */
export type Taxi = { id: number; kind: CarKind; x: number; y: number; z: number; yaw: number; pitch: number; v: number; driven: boolean; brake: boolean; /** a townsperson sits in the back */ fare: boolean; /** the driver's friends who ride along, by seat (client ids, 0: nobody; along.ts) */ seats: readonly number[] };

/** The one this player drives, as it is drawn now; `hidden`: they look out of it. */
export const carIn = { /** the taxi a friend drives this player in (along.ts; 0: none) */ id: 0 };
export const mine = { on: false, kind: 'taxi' as CarKind, hidden: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, brake: false, /** the driver's own foot on the brake */ pressed: false, fare: false };

/** Standing ones: their height and tilt are looked up once the ground is there, and again when they have been moved. */
const stood = new Map<number, { x: number; z: number; yaw: number; y: number; pitch: number }>();
const fit = { y: 0, pitch: 0 }, pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
/** How each driven one moved, for its speed and brake lights. */
const moved = new Map<number, { x: number; z: number; t: number; v: number; brake: boolean; y: number; pitch: number }>();
const pool: Taxi[] = [], NOBODY: readonly number[] = [0, 0, 0];

function put(n: number, id: number, kind: CarKind, x: number, y: number, z: number, yaw: number, pitch: number, v: number, driven: boolean, brake: boolean, fare = false) {
    const seats = (driven && away.get(id)?.along) || NOBODY;
    const t = pool[n] ??= {} as Taxi;
    t.id = id; t.kind = kind; t.x = x; t.y = y; t.z = z; t.yaw = yaw; t.pitch = pitch; t.v = v; t.driven = driven; t.brake = brake; t.fare = fare; t.seats = seats;
}

/** Left so high over the terrain with nothing solid under it, it hangs in the air (m). */
const LEFT_UP = 1;
function standing(id: number, x: number, y: number | null, z: number, yaw: number, spec: CarSpec) {
    let s = stood.get(id);
    if (s && s.x === x && s.z === z && s.yaw === yaw) return s;
    const g = y ?? heightAt(x, z);
    if (g === null || heightAt(x, z) === null) return null;
    const t = heightAt(x, z)!, near = onWheels(x, g, z, yaw, fit, spec.axle);
    // (nothing solid under it where it was left: its driver went out of the game in the middle of a jump, so down on the ground it goes)
    const solid = near || (g > t + LEFT_UP && onWheels(x, t, z, yaw, fit, spec.axle));
    s = { x, z, yaw, y: solid ? fit.y : g, pitch: solid ? fit.pitch : 0 };
    // (not solid yet: the terrain alone; looked at again until it is)
    if (solid) stood.set(id, s);
    return s;
}

/** The driver of taxi `id` on another page, as they are drawn now. */
function driverOf(id: number): { id: number } | null {
    for (const [who, what] of riders) if (what === id && who !== bikes.me()) return { id: who };
    return null;
}

/** Somebody else's car is on its wheels when the ground under them is this near where their pose says (m). */
const ON = 0.6;
/** How high somebody else's car is drawn: on the ground under its wheels when their pose is near it (the pose comes
 *  15 times a second, the ground is exact), where the pose says when it is well above (a truck in a jump), and
 *  between the two in between, so it leaves the ground and comes down to it without a jerk. */
export function drawnY(ground: number, pose: number): number {
    const k = Math.min(1, Math.max(0, (Math.abs(pose - ground) - ON / 2) / ON));
    return ground + (pose - ground) * k * k * (3 - 2 * k);
}

/** The taxis at `now` (performance.now(), as the players' poses): the first `n` of `list`. Reused from call to call. */
export function taxis(now: number): { list: readonly Taxi[]; n: number } {
    let n = 0;
    for (const b of ALL) {
        const a = away.get(b.id), spec = SPECS[b.kind];
        if (bikes.mine === b.id) { if (mine.on) put(n++, b.id, b.kind, mine.x, mine.y, mine.z, mine.yaw, mine.pitch, mine.v, true, mine.brake, mine.fare); continue; }
        if (a?.rider) {
            const who = driverOf(b.id), r = who && remotes.get(who.id);
            if (!r || !r.samples.length || !sameWorld(r.samples[r.samples.length - 1]!.e.adv)) continue;
            poseAt(r, now, pose);
            if (!atWheel(pose.anim)) continue;
            let m = moved.get(b.id);
            if (!m || Math.hypot(pose.x - m.x, pose.z - m.z) > 20) moved.set(b.id, m = { x: pose.x, z: pose.z, t: now, v: 0, brake: false, y: pose.y, pitch: 0 });
            const dt = (now - m.t) / 1000;
            if (dt > 0.008) {
                const v = -((pose.x - m.x) * Math.sin(pose.yaw) + (pose.z - m.z) * Math.cos(pose.yaw)) / dt, was = m.v;
                m.v += (v - m.v) * Math.min(1, dt * 10);
                const lost = (was - m.v) / dt;
                m.brake = Math.abs(m.v) < 0.2 || lost > (m.brake ? 0.6 : 1.6);
                const seen = onWheels(pose.x, pose.y, pose.z, pose.yaw, fit, spec.axle), on = seen && Math.abs(fit.y - pose.y) < ON;
                m.y = seen ? drawnY(fit.y, pose.y) : pose.y;
                if (on) m.pitch += (fit.pitch - m.pitch) * Math.min(1, dt * 12);
                m.x = pose.x; m.z = pose.z; m.t = now;
            }
            put(n++, b.id, b.kind, pose.x, m.y, pose.z, pose.yaw, m.pitch, m.v, true, m.brake, pose.anim === FARE_ANIM);
            continue;
        }
        const s = a ? standing(b.id, a.x, a.y, a.z, a.yaw, spec) : standing(b.id, b.x, null, b.z, b.yaw, spec);
        if (s) put(n++, b.id, b.kind, s.x, s.y, s.z, s.yaw, s.pitch, 0, false, false);
    }
    return { list: pool, n };
}

/** How near its side one has to be to get in (m). */
const REACH = 1.5;

/** The car nearest (x, y, z) that one can get into and that is `ok`; or null. */
export function carNear(x: number, y: number, z: number, ok: (t: Taxi) => boolean, now = performance.now()): Taxi | null {
    const { list, n } = taxis(now);
    let best: Taxi | null = null, least = REACH;
    for (let i = 0; i < n; i++) {
        const t = list[i]!, dx = x - t.x, dz = z - t.z;
        if (Math.abs(t.y - y) > 1.5 || !ok(t)) continue;
        const k = SPECS[t.kind], s = Math.sin(t.yaw), c = Math.cos(t.yaw), along = Math.abs(dx * s + dz * c), side = Math.abs(dx * c - dz * s);
        const d = Math.hypot(Math.max(0, along - k.halfLen), Math.max(0, side - k.halfWid));
        if (d < least) { least = d; best = t; }
    }
    return best && { ...best };
}
/** The one to drive at (x, y, z), or null. */
export const taxiNear = (x: number, y: number, z: number, now = performance.now()): Taxi | null => carNear(x, y, z, (t) => !t.driven, now);

/** Car `id` as it is now, or null. */
export function carOf(id: number, now = performance.now()): Taxi | null {
    const { list, n } = taxis(now);
    for (let i = 0; i < n; i++) if (list[i]!.id === id) return list[i]!;
    return null;
}

/** Where whoever sits on a car's seat has their feet, in its frame (x to the right, -z ahead): beside the driver, behind them, behind on the right. */
export const SEATS = [{ x: 0.36, y: 0, z: 0.05 }, { x: -0.36, y: 0, z: 0.8 }, { x: 0.36, y: 0, z: 0.8 }] as const;
const frame: CabinFrame = { x: 0, y: 0, z: 0, yaw: 0, slope: 0 };
/** A car as the riding knows vehicles (vehicles/cabin.ts); reused from call to call. */
export function frameOf(t: Pick<Taxi, 'x' | 'y' | 'z' | 'yaw' | 'pitch'>, out = frame): CabinFrame {
    out.x = t.x; out.y = t.y; out.z = t.z; out.yaw = t.yaw; out.slope = t.pitch;
    return out;
}
/** Their names over the roof, one above the other: so far apart (m). */
const NAMES = 0.3;
/** Somebody else who rides along in a friend's taxi, at their place in it as it is drawn now, whatever their own late state says:
 *  `pose` is corrected in place. False: they don't, or it isn't seen. */
export function alongTaxi(who: number, now: number, pose: { x: number; y: number; z: number; yaw: number; speed?: number; dir?: number }): boolean {
    const at = alongs.get(who), t = at && carOf(at.id, now);
    if (!t) return false;
    const s = SEATS[at!.seat] ?? SEATS[0];
    toWorld(frameOf(t), s.x, s.y, s.z, pose);
    pose.y += NAMES * (at!.seat + 1);
    pose.yaw = t.yaw; pose.speed = 0; pose.dir = 0;
    return true;
}

/** Whether every taxi is away while one stands in the rank: what to say there. */
export const rankEmpty = (x: number, z: number): CarKind | '' => BAYS.every((b) => away.has(b.id)) && BAYS.some((b) => Math.hypot(b.x - x, b.z - z) < 4) ? 'taxi'
    : TRUCK_BAYS.every((b) => away.has(b.id)) && TRUCK_BAYS.some((b) => Math.hypot(b.x - x, b.z - z) < 6) ? 'monster' : '';

/** Where one gets out of a car at (x, y, z): by one's own door (the driver's 0, then as SEATS), else another, else behind or in front. */
export function outOf(b: PlayerBody, x: number, y: number, z: number, yaw: number, spec: CarSpec = TAXI, door = 0): { x: number; y: number; z: number } | null {
    const s = Math.sin(yaw), c = Math.cos(yaw), w = spec.halfWid + 0.5, l = spec.halfLen + 0.65;
    const ways = [[-w, -0.3], [w, -0.3], [-w, 1], [w, 1], [0, l], [0, -l]] as const;
    for (const [side, along] of [ways[door]!, ...ways]) {
        const px = x + c * side + s * along, pz = z - s * side + c * along, g = underOnPath(px, y, pz);
        if (g !== null && Math.abs(g - y) < 0.7 && b.clearAt(px, g, pz)) return { x: px, y: g, z: pz };
    }
    return null;
}
