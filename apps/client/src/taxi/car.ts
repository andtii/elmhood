// The taxi one drives, a tick at a time: how it goes (bikes/ride.ts with a car's numbers), what holds
// it (what is solid ahead, people, zebras, level crossings: ahead.ts, the street's limit), and moving
// it: a box cast ahead, its height from the ground under each axle. The player's own body sits in its
// middle and is moved along. Tested in a Rapier world.
import type RAPIER from '@dimforge/rapier3d-compat';
import { DRIVE_HALF_LEN, DRIVE_HALF_WID, wrapAngle } from '@elmhood/protocol';
import { stepRide, type Ride, type RideKind } from '../bikes/ride.ts';
import { underOnPath } from '../bikes/wheelGround.ts';
import { sim } from '../physics/loop.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { PLAYER_QUERY_GROUPS } from '../physics/groups.ts';
import { TOP, forCrossing, forPeople, forZebras, lookFor, stopping, type Closed, type Going, type Place, type Who } from './ahead.ts';

export const CAR: RideKind = { cruise: TOP, sprint: TOP, back: 2.2, accel: 2.8, coast: 1.1, brake: 7, crash: 8, grip: 5, turn: 1.1, follow: 3.5, ahead: 1.1, hill: 0.4, down: 0.3, roll: 0, lean: 0, round: 4.2 };

/** What kind of car it is: how it goes (`kind`, `top` m/s at most), how big (half its length and width, its axles from its
 *  middle, its box over the ground: half its height and how high its middle is), what it climbs (`step` up, `drop` down,
 *  from its front wheels to under its bumper), how fast it may go turned hard (`bend`), off the streets at least (`rough`
 *  m/s: 0 keeps what is round it allows) and whether it leaves the ground over a crest (`air`). The taxi's is TAXI; a
 *  monster truck's is in monster/truck.ts. */
export type CarSpec = { kind: RideKind; top: number; halfLen: number; halfWid: number; axle: number; boxH: number; boxUp: number; step: number; drop: number; bend: number; rough: number; air: boolean };
export const TAXI: CarSpec = { kind: CAR, top: TOP, halfLen: DRIVE_HALF_LEN, halfWid: DRIVE_HALF_WID, axle: 1.52, boxH: 0.45, boxUp: 0.92, step: 0.34, drop: 0.8, bend: 5.2, rough: 0, air: false };
/** Falling (m/s²); in the air at least this long before it can land again (s), and it leaves the ground over a crest only
 *  going up at this much (m/s) and this far over the ground ahead (m). */
const G = 9.81, AIR_MIN = 0.12, LIFT = 1.2, OVER = 0.12;
/** No jump lasts this long (s): it falls and finds no ground, so one may get out of it. */
const LOST = 4;
/** Over an edge higher than this (m) it falls rather than steps down. */
const FALL = 0.35;
/** It stops this far short of a wall (m), and never comes nearer than this. */
const OFF_WALL = 0.3, SKIN = 0.05;
/** Turned hard it comes down to its `bend` at so many m/s²: nobody has to know that one brakes before a bend. */
const EASE = 4.5;
/** Pulling out of the rank: so far on and so long (m, s). */
const OUT_ON = 5, OUT_TIME = 1.7;
/** What it feels ahead for: all but loose things and sensors (Rapier's QueryFilterFlags). */
const SOLID = 4 | 8;
/** s standing at a zebra before whoever only stands there is passed. */
const PATIENCE = 6;

/** A car's height and pitch at (x, z) turned `yaw`, from the ground under its axles; false where there is none (`out` as it was). */
export function onWheels(x: number, y: number, z: number, yaw: number, out: { y: number; pitch: number }, axle = TAXI.axle, most = 0.35): boolean {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const f = underOnPath(x - s * axle, y, z - c * axle), r = underOnPath(x + s * axle, y, z + c * axle);
    if (f === null && r === null) return false;
    const yf = f ?? r!, yr = r ?? f!;
    out.y = (yf + yr) / 2;
    out.pitch = Math.max(-most, Math.min(most, Math.atan2(yf - yr, 2 * axle)));
    return true;
}

export type Wheel = { ahead: number; aim: number; brake: boolean };
/** What is round it now. `limit`: the most it may do here (m/s). */
export type Round = { who: readonly Who[]; n: number; zebras: readonly Place[]; closed: Closed | null; limit: number; pace: number; edge: (x: number, z: number, vx: number, vz: number) => boolean; /** in a street, not beside one */ street?: boolean };

export class Car {
    readonly ride: Ride;
    pitch = 0;
    /** why it holds back: '' it doesn't, 'who' (people, a zebra), 'train', 'wall' */
    held: '' | 'who' | 'train' | 'wall' = '';
    /** s it has got nowhere against something solid though asked to */
    stuck = 0;
    /** pulling out by itself: from its bay, `side` m to the left on the way, `t` s so far */
    private out: { x: number; z: number; yaw: number; side: number; t: number } | null = null;
    private at = { x: 0, y: 0, z: 0 };
    private readonly fit = { y: 0, pitch: 0 };
    private atZebra = 0;
    /** In the air: going up (m/s) and for how long (s); `rise`: how fast the ground under it went up the last tick. */
    vy = 0;
    air = 0;
    private rise = 0;
    /** a landing's bump, for the springs and the sound (m/s down it came at), taken by whoever draws it */
    landed = 0;
    private readonly box: RAPIER.Shape;
    /** ...and what is felt with when it stands against something already, so that it can always get away. */
    private readonly core: RAPIER.Shape;
    private readonly q = { x: 0, y: 0, z: 0, w: 1 };
    private readonly c = { x: 0, y: 0, z: 0 };
    private readonly d = { x: 0, y: 0, z: 0 };
    private readonly going: Going = { x: 0, y: 0, z: 0, yaw: 0, rate: 0, v: 0 };

    constructor(R: typeof RAPIER, x: number, y: number, z: number, yaw: number, readonly spec: CarSpec = TAXI) {
        this.ride = { v: 0, yaw, rate: 0, stuck: 0 };
        this.at = { x, y, z };
        this.box = new R.Cuboid(spec.halfWid - 0.04, spec.boxH, spec.halfLen - 0.03);
        this.core = new R.Cuboid(spec.halfWid - 0.2, spec.boxH - 0.15, spec.halfLen - 0.2);
        this.settle();
    }

    /** Whether one may get out now: standing on the ground, or lost in the air. */
    get letsOut() { return this.air ? this.air > LOST : Math.abs(this.ride.v) < 0.5 && !this.pulling; }

    get x() { return this.at.x; }
    get y() { return this.at.y; }
    get z() { return this.at.z; }

    /** The turn and place of its box at (x, y, z). */
    private pose(x: number, y: number, z: number, yaw: number) {
        // (yaw, then up by its pitch)
        const a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), e = Math.sin(this.pitch / 2), f = Math.cos(this.pitch / 2), q = this.q;
        q.x = b * e; q.y = a * f; q.z = -a * e; q.w = b * f;
        this.c.x = x; this.c.y = y + this.spec.boxUp; this.c.z = z;
    }

    /** Whether something solid stands in it there. */
    private touches(x: number, y: number, z: number, yaw: number, b: PlayerBody | null): boolean {
        if (!sim.world) return false;
        this.pose(x, y, z, yaw);
        return !!sim.world.intersectionWithShape(this.c, this.q, this.box, SOLID, PLAYER_QUERY_GROUPS, b?.collider);
    }
    /** Room for it at (x, y, z), turned `yaw`? */
    fits(x: number, y: number, z: number, yaw: number, b: PlayerBody | null) { return !this.touches(x, y, z, yaw, b); }

    /** How far (m, at most `far`) it can go along (dx, dz) before it meets something. */
    private free(dx: number, dy: number, dz: number, far: number, b: PlayerBody): number {
        if (!sim.world) return far;
        const shape = this.touches(this.at.x, this.at.y, this.at.z, this.ride.yaw, b) ? this.core : this.box;
        this.d.x = dx; this.d.y = dy; this.d.z = dz;
        const hit = sim.world.castShape(this.c, this.q, this.d, shape, 0, far, false, SOLID, PLAYER_QUERY_GROUPS, b.collider);
        return hit ? hit.time_of_impact : far;
    }

    /** Down on its wheels where it is. */
    private settle() {
        if (this.wheels()) { this.at.y = this.fit.y; this.pitch = this.fit.pitch; }
    }
    private wheels() { return onWheels(this.at.x, this.at.y + (this.air ? 0.3 : 0), this.at.z, this.ride.yaw, this.fit, this.spec.axle, this.spec.air ? 0.5 : 0.35); }

    /** How fast it may go here (m/s): the street's limit, or off the streets at least its own `rough`. */
    limitIn(round: Round): number {
        const k = this.spec;
        return k.rough && !round.street ? Math.max(round.limit, k.rough) : round.limit;
    }

    /** Down on its wheels, or on through the air: over a crest going up fast enough it leaves the ground (`spec.air`),
     *  falls, and lands where the ground meets it. */
    private fly(dt: number) {
        if (!this.spec.air) { this.settle(); return; }
        const p = this.at, was = p.y, seen = this.wheels();
        // (the ground is looked for only so far below: high up, nothing yet)
        const ground = seen ? this.fit.y : -Infinity;
        if (!seen && !this.air) { this.vy = Math.max(0, this.rise); this.air = dt; p.y = was + this.vy * dt; return; }
        if (this.air > 0) {
            this.vy -= G * dt;
            p.y += this.vy * dt;
            this.air += dt;
            // the nose drops a little as it flies
            this.pitch += (Math.max(-0.3, Math.min(0.3, Math.atan2(this.vy, Math.max(4, Math.abs(this.ride.v))))) - this.pitch) * Math.min(1, dt * 2);
            // it lands when a wheel meets the ground (not the middle between them: over a lip one axle is still above it)
            const touch = seen ? ground + Math.abs(Math.tan(this.fit.pitch)) * this.spec.axle : -Infinity;
            if (p.y <= touch && this.air > AIR_MIN && this.vy < 0) { this.landed = -this.vy; p.y = Math.max(ground, Math.min(p.y, touch)); this.vy = 0; this.air = 0; this.rise = 0; this.pitch = this.fit.pitch; }
            return;
        }
        // on the ground: over a crest (the ground falls away faster than it was rising) it flies on as it was going,
        // and over an edge it falls
        if ((this.rise > LIFT && ground < was - OVER) || ground < was - FALL) { this.vy = Math.max(0, this.rise); this.air = dt; p.y = was + this.vy * dt; return; }
        // (no faster up than the way it leans takes it at its speed: a wheel up on a wreck or a tyre is a step, not a flight)
        this.rise = Math.min((ground - was) / dt, Math.max(0, Math.tan(this.fit.pitch) * this.ride.v));
        p.y = ground; this.pitch = this.fit.pitch;
    }

    /** Stands at (x, y, z) now. */
    put(x: number, y: number, z: number, yaw: number) {
        this.at.x = x; this.at.y = y; this.at.z = z;
        this.ride.yaw = yaw; this.ride.v = this.ride.rate = 0;
        this.stuck = 0;
        this.out = null;
        this.settle();
    }

    /** Out of a row with others close before and behind it: a little on and `side` m to the left (right below 0), if there is room there and nobody. */
    pullOut(side: number, i: Pick<Round, 'who' | 'n'>, b: PlayerBody): boolean {
        const { x, y, z } = this.at, yaw = this.ride.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), tx = x + fx * OUT_ON + fz * side, tz = z + fz * OUT_ON - fx * side;
        // room beside it all the way, and where it ends
        for (const k of [0.5, 0.75, 1]) if (!this.fits(x + (tx - x) * k + fz * side * (1 - k), y, z + (tz - z) * k - fx * side * (1 - k), yaw, b)) return false;
        for (let k = 0; k < i.n; k++) { const w = i.who[k]!, dx = w.x - x, dz = w.z - z, along = dx * fx + dz * fz, left = dx * fz - dz * fx; if (along > -4 && along < OUT_ON + 6 && left * Math.sign(side) > -1.5 && left * Math.sign(side) < Math.abs(side) + 2) return false; }
        this.out = { x, z, yaw, side, t: 0 };
        return true;
    }
    get pulling() { return this.out !== null; }

    private pull(b: PlayerBody, dt: number) {
        const o = this.out!, p = this.at, fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw);
        o.t = Math.min(OUT_TIME, o.t + dt);
        const u = o.t / OUT_TIME, on = OUT_ON * u * u * (1.5 - 0.5 * u), side = o.side * u * u * (3 - 2 * u);
        p.x = o.x + fx * on + fz * side; p.z = o.z + fz * on - fx * side;
        const r = this.ride, was = r.yaw;
        r.yaw = o.yaw + Math.atan2(o.side * 6 * u * (1 - u), OUT_ON * (3 * u - 1.5 * u * u) + 0.8) * 0.7;
        r.rate = (r.yaw - was) / dt;
        r.v = (OUT_ON * (3 * u - 1.5 * u * u)) / OUT_TIME;
        if (u >= 1) { this.out = null; r.rate = 0; }
        this.settle();
        b.motor.vx = b.motor.vz = b.motor.vy = 0;
        b.moveTo(p.x, p.y + FOOT + 0.04, p.z, dt);
    }

    /** The most speed what is round it allows the way it goes, and why (`held`). */
    private allowed(i: Round, back: boolean, b: PlayerBody): number {
        const r = this.ride, g = this.going, way = back ? -1 : 1;
        g.x = this.at.x; g.y = this.at.y; g.z = this.at.z; g.yaw = r.yaw; g.rate = r.rate;
        g.v = back ? Math.min(r.v, -0.01) : r.v;
        const dx = -Math.sin(r.yaw) * way, dz = -Math.cos(r.yaw) * way, look = lookFor(r.v);
        const people = forPeople(g, i.who, i.n), at = forZebras(g, i.zebras, i.who, i.n);
        const zebra = at < 90 && this.atZebra > PATIENCE ? forZebras(g, i.zebras, i.who, i.n, true) : at;
        const train = i.closed ? forCrossing(g, i.closed) : 99;
        const wall = stopping(this.free(dx, Math.sin(this.pitch) * way, dz, look, b) - OFF_WALL);
        this.zebra = at;
        const most = Math.min(people, zebra, train, wall);
        this.held = most > Math.max(1, Math.abs(r.v)) ? '' : most === wall ? 'wall' : most === train ? 'train' : 'who';
        return most;
    }
    private zebra = 99;

    /** One tick; the player's body goes along in its middle. */
    tick(b: PlayerBody, i: Wheel, round: Round, dt: number) {
        if (this.out) { this.pull(b, dt); return; }
        const r = this.ride, p = this.at, back = i.ahead < -0.1 ? r.v <= 0.05 : r.v < 0;
        const most = this.allowed(round, back, b);
        this.atZebra = this.zebra < 0.5 && Math.abs(r.v) < 0.3 ? this.atZebra + dt : this.zebra < 90 ? this.atZebra : 0;
        const k = this.spec, turned = Math.max(0, Math.min(1, (Math.abs(wrapAngle(i.aim - r.yaw)) - 0.12) / 0.35)), bend = k.top + (k.bend - k.top) * turned;
        const here = this.limitIn(round);
        const limit = Math.min(bend, here) * round.pace, was = r.yaw;
        if (r.v > bend) r.v = Math.max(bend, r.v - EASE * dt);
        // the gas asks for a share of the limit here, so a slower street is come down to softly
        // (in the air the wheels neither drive nor steer; and while it brakes for something the gas does nothing, or it would brake less than it counts on)
        const ahead = this.air || (!back && most < r.v) ? 0 : i.ahead > 0 ? (i.ahead * limit) / k.top : i.ahead;
        if (this.air) r.rate = 0;
        else stepRide(r, { ahead: ahead > 0 && ahead <= 0.05 ? 0.06 : ahead, aim: i.aim, fast: false, brake: i.brake || (!back && most <= 0), slope: this.pitch, block: back ? 99 : most }, dt, k.kind);
        if (back && -r.v > most) r.v = -most;
        // turning it sweeps its corners round: not into anything
        if (r.yaw !== was && this.touches(p.x, p.y, p.z, r.yaw, b) && !this.touches(p.x, p.y, p.z, was, b)) { r.yaw = was; r.rate = 0; }
        let go = r.v * dt;
        const way = go < 0 ? -1 : 1, fx = -Math.sin(r.yaw) * way, fz = -Math.cos(r.yaw) * way;
        if (go !== 0) {
            const far = Math.abs(go), room = this.free(fx, Math.sin(this.pitch) * way, fz, far + 2 * SKIN, b) - SKIN;
            const nosed = k.halfLen + 0.05, at = p.y + Math.tan(this.pitch) * way * k.axle, nose = this.air ? null : underOnPath(p.x + fx * nosed, at, p.z + fz * nosed);
            // (in the air nothing under it is a step; only what is solid ahead stops it)
            // (no ground found under its nose: an edge for a taxi, a crest to fly off for a truck)
            const step = !this.air && (nose === null ? !k.air : nose - at > k.step || nose - at < -(k.air ? 99 : k.drop));
            if (step || room < far || round.edge(p.x + fx * k.halfLen, p.z + fz * k.halfLen, fx * 3, fz * 3)) { go = step || room <= 0 || room >= far ? 0 : room * way; r.v = 0; this.held = 'wall'; }
        }
        p.x += Math.abs(go) * fx; p.z += Math.abs(go) * fz;
        this.fly(dt);
        this.stuck = i.ahead !== 0 && this.held === 'wall' && Math.abs(r.v) < 0.2 ? this.stuck + dt : Math.abs(r.v) > 1 ? 0 : this.stuck;
        b.motor.vx = b.motor.vz = b.motor.vy = 0;
        b.moveTo(p.x, p.y + FOOT + 0.04, p.z, dt);
        r.yaw = wrapAngle(r.yaw);
    }
}
