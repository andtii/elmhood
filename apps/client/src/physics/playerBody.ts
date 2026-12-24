// The player's body, one fixed tick at a time: a capsule collider moved by Rapier's kinematic
// character controller with the motor (motor.ts) deciding the motion, riding carriers and pushed
// out of their way (carriers.ts). Plain code over a Rapier world, no components, so it runs in
// tests against a real world (playerBody.test.ts); Player.tsx drives it.
import { Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER, newMotor, stepMotor, afterMove, land, leave, knock, walkable, type Ground, type MotorConfig } from './motor.ts';
import { carrierOf, carryPoint, pushOut, velocityAt, yawDelta, type Carrier } from './carriers.ts';
import { count } from './debug.ts';
import { solidLater } from './later.ts';
import { crowd, type CrowdOut, type Mover } from './crowd.ts';
import { PLAYER_GROUPS, PLAYER_QUERY_GROUPS } from './groups.ts';

export const HALF = 0.55, RADIUS = 0.3;          // capsule: 1.7 m tall
export const FOOT = HALF + RADIUS;               // capsule centre above the feet
export const HEIGHT = 2 * FOOT;
const PROBE = 0.12;                              // m: how far below the capsule the ground still counts
/** Highest kerb or stair the player steps up without jumping (m). */
export const STEP_HEIGHT = 0.4;
/** On a bicycle: a kerb, and how steep (rad). */
export const BIKE_STEP = 0.22, BIKE_SLOPE = (24 * Math.PI) / 180;
const HAIR = 0.03;
/** Least horizontal distance taken when stepping up (m): enough to get the capsule's round
 *  bottom over the tread, where the ground probe finds it. */
const STEP_REACH = 0.15;
/** A thinner body to look past a wall it touches for the floor, its feet as low (m): as thin again as it can have got into the wall. */
const SLIM = RADIUS / 2;
/** A fall that gets no farther than this in a tick (m) has ended on something. */
const HELD = 1e-3;
const LEVEL: Ground = { nx: 0, ny: 1, nz: 0 };
/** Ticks the ground probe may miss while riding before it counts as getting off. */
const OFF_TICKS = 3;

type R = typeof RAPIER;
export type Want = { x: number; z: number; jump: boolean };

export class PlayerBody {
    readonly collider: RAPIER.Collider;
    readonly controller: RAPIER.KinematicCharacterController;
    readonly motor = newMotor();
    /** feet at the last two ticks (frames interpolate between them) */
    readonly prev = new Vector3();
    readonly curr = new Vector3();
    /** world velocity after the latest tick (motor + the carrier stood on) */
    readonly vel = new Vector3();
    /** what is under the feet, and the carrier stood on */
    ground: Ground = null;
    riding: Carrier | null = null;
    /** yaw the carrier turned us this tick (radians, rotation.y sense): the caller adds it */
    turned = 0;
    /** impact speed of the latest landing (m/s), until the caller reads and clears it */
    impact = 0;
    /** called for every collider the controller ran into this tick (loose props get kicked) */
    onTouch: ((collider: RAPIER.Collider, vel: Vector3) => void) | null = null;
    /** other people near us this tick, `movers[0..nMovers)` (filled by the caller, crowd.ts) */
    movers: Mover[] = [];
    nMovers = 0;
    /** mover contacts so far (ticks × movers touched) */
    bumped = 0;
    private readonly crowdOut: CrowdOut = { px: 0, pz: 0, touching: 0 };
    private readonly feet = new Vector3();

    /** the highest step it takes (m): lower on a bicycle */
    private climb = STEP_HEIGHT;
    private offFor = 0;
    /** ticks in a row in which the fall got nowhere: from the second on something is under the feet, whether the probe finds it or not
     *  (one alone is the controller stopping dead, as it does now and then: no ground to jump from) */
    private held = 0;
    private readonly slim: RAPIER.Capsule;
    private readonly hits: Carrier[] = [];
    private readonly wanted = { x: 0, y: 0, z: 0 };
    private readonly stepMove = { x: 0, y: 0, z: 0 };
    private readonly stepOut = { x: 0, y: 0, z: 0 };
    private readonly got = { x: 0, y: 0, z: 0 };
    private readonly centre = new Vector3();
    private readonly moved = new Vector3();
    private readonly cv = new Vector3();
    private static readonly ident = { x: 0, y: 0, z: 0, w: 1 };
    private static readonly down = { x: 0, y: -1, z: 0 };

    constructor(private readonly R: R, private readonly world: RAPIER.World, private readonly cfg: MotorConfig = PLAYER) {
        this.collider = world.createCollider(R.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(PLAYER_GROUPS));
        const c = world.createCharacterController(0.03);
        c.enableAutostep(STEP_HEIGHT, 0.2, false); // kerbs and stairs (stepUp() covers its misses), not onto loose props
        c.enableSnapToGround(0.3);
        c.setMaxSlopeClimbAngle(cfg.maxSlope);
        c.setMinSlopeSlideAngle(cfg.maxSlope);
        c.setApplyImpulsesToDynamicBodies(true);
        c.setCharacterMass(80);
        this.controller = c;
        this.slim = new R.Capsule(FOOT - SLIM, SLIM);
    }

    /** Put the feet at (x, y, z), at rest. */
    place(x: number, y: number, z: number) {
        // the ground there, if it waited for the end of a ride (later.ts): put down on it, never through it
        solidLater.ensure(x, z);
        // just clear of the ground: the controller keeps a small gap and must not start inside
        this.collider.setTranslation({ x, y: y + FOOT + 0.04, z });
        this.curr.set(x, y, z);
        this.prev.copy(this.curr);
        this.reset();
    }

    /** On a bicycle (`on`) it climbs no stairs and nothing steep. */
    cycling(on: boolean) {
        this.climb = on ? BIKE_STEP : STEP_HEIGHT;
        this.controller.enableAutostep(this.climb, 0.2, false);
        this.controller.setMaxSlopeClimbAngle(on ? BIKE_SLOPE : this.cfg.maxSlope);
    }

    /** Forget all motion (teleports, fly mode). */
    reset() {
        Object.assign(this.motor, newMotor());
        this.riding = null;
        this.ground = null;
        this.offFor = 0;
        this.held = 0;
        this.vel.set(0, 0, 0);
    }

    /** Move the capsule centre directly (fly mode) and record the tick. */
    moveTo(x: number, y: number, z: number, dt: number) {
        const p = this.collider.translation();
        this.collider.setTranslation({ x, y, z });
        this.vel.set((x - p.x) / dt, (y - p.y) / dt, (z - p.z) / dt);
        this.record();
    }

    /** Could one stand with the feet at (x, y, z): the capsule there touches nothing (walls, furniture,
     *  other people), and there is floor under it within 0.4 m. For getting up from a seat. */
    clearAt(x: number, y: number, z: number): boolean {
        const R = this.R, at = { x, y: y + FOOT + 0.06, z };
        let hit = false;
        this.world.intersectionsWithShape(at, PlayerBody.ident, this.collider.shape, () => { hit = true; return false; }, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider);
        if (hit) return false;
        const ray = new R.Ray({ x, y: y + 0.3, z }, PlayerBody.down);
        return !!this.world.castRay(ray, 0.7, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider);
    }

    /** What is under the capsule (normal and the collider), from a short downward shape cast. */
    probe(): { n: Ground; handle: number; gap: number } | null {
        // (a wall one touches is met first, at no distance, and says nothing of the floor)
        return this.below(this.collider.shape) ?? this.below(this.slim);
    }

    private below(shape: RAPIER.Shape): { n: Ground; handle: number; gap: number } | null {
        const col = this.collider;
        const hit = this.world.castShape(col.translation(), PlayerBody.ident, PlayerBody.down, shape, 0, PROBE, true,
            this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS, col);
        if (!hit) return null;
        let { x, y, z } = hit.normal1;
        if (y < 0) { x = -x; y = -y; z = -z; }
        if (y < 0.1) return null;      // a wall beside us is not ground
        return { n: { nx: x, ny: y, nz: z }, handle: hit.collider.handle, gap: hit.time_of_impact };
    }

    /** One tick of walking physics: `want` is the wanted horizontal velocity and a jump press. */
    step(dt: number, want: Want) {
        const { collider: col, motor, centre, moved, cv } = this;
        this.turned = 0;
        // 1. ride whatever carried us at the last tick (a train moved under us)
        const p0 = col.translation();
        centre.set(p0.x, p0.y, p0.z);
        if (this.riding && !this.riding.teleported) {
            // The capsule stays vertical. Carry its feet, since rotating its
            // centre with a pitching deck makes the feet skate across it.
            carryPoint(this.riding, this.feet.set(centre.x, centre.y - FOOT, centre.z), moved);
            centre.set(moved.x, moved.y + FOOT, moved.z);
            col.setTranslation(centre);
            this.turned = yawDelta(this.riding);
        }
        // 2. a carrier that moved into us pushes us out (sideways, or up onto it), and knocks us
        //    aside unless we ride it
        // (collected first: changing the collider inside Rapier's query callback is not allowed)
        const hits = this.hits;
        hits.length = 0;
        this.world.intersectionsWithShape(centre, PlayerBody.ident, col.shape, (other) => {
            const c = carrierOf(other.handle);
            if (c) hits.push(c);
            return true;
        }, this.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, col);
        for (const c of hits) {
            const side = pushOut(c, centre, RADIUS, HALF, moved);
            if (side === 0) continue;
            centre.add(moved);
            col.setTranslation(centre);
            count(c === this.riding ? 'pushRiding' : 'push');
            if (side !== 2 && c !== this.riding) {
                velocityAt(c, centre, cv);
                if (cv.lengthSq() > 1) { knock(motor, cv, moved.x, moved.z); count('knock'); }
            }
        }
        // 3. what we stand on now; getting on or off a moving carrier changes the frame
        const g = this.probe();
        // only standing on a carrier rides it: brushing its side does not
        let on = g && walkable(g.n, this.cfg) ? carrierOf(g.handle) ?? null : null;
        // held up by something it doesn't find: that is ground too
        this.ground = g ? g.n : this.held > 1 ? LEVEL : null;
        // a probe that misses for a tick or two (bumps, the controller's offset) is not getting
        // off: only a jump or a few ticks without ground are
        if (!on && this.riding && !g && !motor.jumped && this.offFor < OFF_TICKS) { on = this.riding; this.offFor++; }
        else this.offFor = 0;
        if (on !== this.riding) {
            if (this.riding) { leave(motor, velocityAt(this.riding, centre, cv)); count('leave'); }
            if (on) { land(motor, velocityAt(on, centre, cv)); count('land'); }
            this.riding = on;
        }
        // 4. the motor, then the character controller
        stepMotor(motor, { wantX: want.x, wantZ: want.z, jump: want.jump }, this.ground, dt, this.wanted, this.cfg);
        // people in the way: give way, get shoved (crowd.ts); the controller keeps it out of walls
        let pushX = 0, pushZ = 0;
        if (this.nMovers > 0) {
            // on a train, motor velocities are relative to it and the others' are not
            if (this.riding) velocityAt(this.riding, centre, cv); else cv.set(0, 0, 0);
            const c = crowd(motor, this.feet.set(centre.x, centre.y - FOOT, centre.z), RADIUS, HEIGHT, this.movers, this.nMovers, dt, this.crowdOut, cv.x, cv.z);
            if (c.touching) {
                pushX = c.px; pushZ = c.pz;
                this.wanted.x = motor.vx * dt + c.px;
                this.wanted.z = motor.vz * dt + c.pz;
                this.bumped += c.touching;
            }
        }
        // standing: close the gap to the ground the probe measured (the controller keeps its offset)
        if (motor.grounded && g) this.wanted.y = Math.min(this.wanted.y, -g.gap);
        // (and on what the probe doesn't find: is it still there?)
        else if (motor.grounded) this.wanted.y = Math.min(this.wanted.y, -2 * HELD);
        this.controller.computeColliderMovement(col, this.wanted, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS);
        const m = this.controller.computedMovement();
        let mx = m.x, my = m.y, mz = m.z;
        const wh = Math.hypot(this.wanted.x, this.wanted.z);
        // now and then the controller stops dead on flat ground for a tick (walking, nobody sees it;
        // on a bicycle it jerks): try again from a hair higher up
        if (this.climb === BIKE_STEP && motor.grounded && wh > 0.02 && Math.hypot(mx, mz) < wh * 0.6) {
            col.setTranslation({ x: centre.x, y: centre.y + HAIR, z: centre.z });
            this.controller.computeColliderMovement(col, this.wanted, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS);
            const n = this.controller.computedMovement();
            if (Math.hypot(n.x, n.z) > Math.hypot(mx, mz) * 1.2) { mx = n.x; my = n.y + HAIR; mz = n.z; }
            col.setTranslation(centre);
        }
        // Rapier's autostep misses kerbs when walking slowly or starting next to one (it takes the
        // edge for a slope): when a move on the ground is blocked, step up, across and down.
        if (motor.grounded && wh > 1e-4 && Math.hypot(mx, mz) < wh * 0.6) {
            const s = this.stepUp(centre, wh);
            if (s) { mx = s.x; my = s.y; mz = s.z; count('stepUp'); }
        }
        this.got.x = mx; this.got.y = my; this.got.z = mz;
        col.setTranslation({ x: centre.x + mx, y: centre.y + my, z: centre.z + mz });
        // the push-out is a displacement, not motion: keep it out of what the motor learns
        this.wanted.x -= pushX; this.wanted.z -= pushZ; this.got.x -= pushX; this.got.z -= pushZ;
        afterMove(motor, this.wanted, this.got, dt);
        if (motor.impact > 0) { this.impact = Math.max(this.impact, motor.impact); motor.impact = 0; }
        this.held = !g && this.wanted.y < -HELD && my > -HELD ? this.held + 1 : 0;
        // (a fall that was cut short is no faster than the body went; the motor keeps its speed for the landing, at the next tick)
        this.vel.set(motor.vx, motor.vy < 0 ? Math.max(motor.vy, Math.min(0, my / dt)) : motor.vy, motor.vz);
        if (this.riding) this.vel.add(velocityAt(this.riding, centre, cv));
        if (this.onTouch) {
            const kcc = this.controller;
            for (let i = 0, n = kcc.numComputedCollisions(); i < n; i++) {
                const c = kcc.computedCollision(i);
                const parent = c?.collider?.parent();
                // loose bodies: dynamic, or kinematic while they follow another player's stream
                if (c?.collider && parent && !parent.isFixed()) this.onTouch(c.collider, this.vel);
            }
        }
        this.record();
    }

    /**
     * Up a step, across the wanted direction (at least STEP_REACH), down onto walkable ground no
     * higher than that: the displacement from `from`, or null when that does not
     * get further than the blocked move. Leaves the collider where it was.
     */
    private stepUp(from: Vector3, wh: number): { x: number; y: number; z: number } | null {
        const col = this.collider, kcc = this.controller, mv = this.stepMove, out = this.stepOut;
        const reach = Math.max(wh, STEP_REACH) / wh;
        const restore = () => col.setTranslation(from);
        mv.x = 0; mv.y = this.climb; mv.z = 0;
        kcc.computeColliderMovement(col, mv, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS);
        const up = kcc.computedMovement().y;
        if (up < 0.05) return null;
        col.setTranslation({ x: from.x, y: from.y + up, z: from.z });
        mv.x = this.wanted.x * reach; mv.y = 0; mv.z = this.wanted.z * reach;
        kcc.computeColliderMovement(col, mv, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS);
        const a = kcc.computedMovement();
        const ax = a.x, az = a.z;
        if (Math.hypot(ax, az) < Math.min(wh, STEP_REACH) * 0.5) { restore(); return null; }
        col.setTranslation({ x: from.x + ax, y: from.y + up, z: from.z + az });
        mv.x = 0; mv.y = -(up + 0.05); mv.z = 0;
        kcc.computeColliderMovement(col, mv, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS);
        const down = kcc.computedMovement().y;
        const rise = up + down;
        col.setTranslation({ x: from.x + ax, y: from.y + rise, z: from.z + az });
        const g = this.probe();
        restore();
        if (rise < 0.01 || rise > this.climb || !g || !walkable(g.n, this.cfg)) return null;
        out.x = ax; out.y = rise; out.z = az;
        return out;
    }

    /** Last resort: below `h - 5` (fell through a seam) goes back on top. `h`: the ground, or the floor of the cellar one is in (hall/geom.ts, floorBelow). */
    rescue(h: number | null) {
        const p = this.collider.translation();
        if (h != null && p.y < h - 5) {
            this.collider.setTranslation({ x: p.x, y: h + 2, z: p.z });
            this.motor.vy = 0;
            this.record();
            this.prev.copy(this.curr);
        }
    }

    private record() {
        const p = this.collider.translation();
        this.prev.copy(this.curr);
        this.curr.set(p.x, p.y - FOOT, p.z);
    }

    dispose() {
        this.world.removeCollider(this.collider, false);
        this.world.removeCharacterController(this.controller);
    }
}
