// The local player at Vattentornet: the lift up and down, the gear from the roof's rack, and
// flying with it once they leave the roof. Player.tsx owns the body and the camera and asks this
// what to do with them; the flying itself is flight.ts, the ride lift.ts, the places site.ts.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { PLAYER_QUERY_GROUPS } from '../physics/groups.ts';
import { heightAt, standAt } from '../world/terrain.ts';
import { bankOf, boundAim, stepFlight, takeOff, velocity, type Flight, type Gear } from './flight.ts';
import { LIFT, liftCamera, liftDone, liftView, type LiftRide, type LiftView } from './lift.ts';
import { ARRIVE, DOOR, onRoof, placeAt, type Spot } from './site.ts';
import { glideUi } from './ui.ts';
import { windFor } from './sound.ts';

type R = typeof RAPIER;
/** Nothing this near under the feet (m) once falling: they have left the roof. */
const CLEAR = 4;
/** How long in the air (s) before the gear comes out. */
const AIR = 0.2;

export type Stick = { ahead: number; aim: number; pull: boolean };

export class Pilot {
    gear: '' | Gear = '';
    flight: Flight | null = null;
    ride: LiftRide | null = null;
    /** After a lift ride, where the player now stands and faces: Player.tsx turns its camera. */
    onPlaced: (yaw: number) => void = () => {};
    private air = 0;
    private placed = false;
    private readonly view: LiftView = { ride: false, black: 0, p: 0, there: false };
    private readonly cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    private readonly vel = { x: 0, y: 0, z: 0 };
    private readonly want = { x: 0, y: 0, z: 0 };
    private readonly down = { x: 0, y: -1, z: 0 };

    constructor(private readonly R: R, private readonly world: RAPIER.World) {}

    /** In the lift or in the air: the body is this module's, not the walking motor's. */
    get busy() { return !!this.ride || !!this.flight; }

    /** What X offers where the feet are (`free`: not on a bicycle, nor in a game). */
    promptAt(b: PlayerBody, free: boolean): typeof glideUi.prompt {
        if (this.busy || !free || !b.motor.grounded) return '';
        const { x, y, z } = b.curr;
        const at = placeAt(x, y, z);
        if (at === 'door') return 'up';
        if (at === 'cabin') return 'down';
        if (at === 'rack') return this.gear === '' ? 'chute' : this.gear === 'chute' ? 'wings' : 'none';
        return '';
    }

    /** X, or the prompt's button. */
    press(b: PlayerBody, free: boolean) {
        if (this.ride) { if (!this.view.there) this.ride.t = Math.max(this.ride.t, LIFT.time - 2 * LIFT.fade); return; } // skip the ride
        const p = this.promptAt(b, free);
        if (p === 'up' || p === 'down') { this.ride = { up: p === 'up', t: 0 }; this.placed = false; if (p === 'down') this.gear = ''; }
        else if (p === 'chute' || p === 'wings') this.gear = p;
        else if (p === 'none') this.gear = '';
    }

    /** One fixed tick while busy (returns false when it isn't, and the motor walks). */
    tick(b: PlayerBody, s: Stick, dt: number): boolean {
        if (this.ride) { this.lift(b, dt); return true; }
        if (this.flight) { this.fly(b, s, dt); return true; }
        return false;
    }

    /** After a walking tick: off the roof with gear on, the gear comes out. */
    walked(b: PlayerBody, yaw: number) {
        if (!this.gear || b.motor.grounded || b.motor.vy > -1) { this.air = 0; return; }
        this.air += 1 / 60;
        if (this.air < AIR || this.below(b) < CLEAR) return;
        this.flight = takeOff(this.gear, yawOf(b, yaw), b.vel.x, b.vel.y, b.vel.z);
        this.air = 0;
    }

    /** Leave whatever this is doing: a jump to an address, fly mode, a game. The gear goes back. */
    stop() {
        this.flight = null; this.ride = null; this.gear = '';
        glideUi.black = 0;
    }

    /** The aim, kept where the flight can turn to. */
    bound(aim: number) { return this.flight ? boundAim(aim, this.flight.yaw) : aim; }

    /** What the others see the figure do, if this decides it. */
    anim(): string | null {
        const f = this.flight;
        if (!f) return null;
        return f.gear === 'wings' ? 'wings' : f.open > 0 ? 'chute' : 'fly';
    }

    /** Positions are not kept while on the tower or in the air: a reload would stand in the shaft
     *  or in a building. The last one kept is from before the door. */
    keepsPosition(b: PlayerBody) { return !this.busy && !onRoof(b.curr.x, b.curr.y, b.curr.z); }

    /** The figure hung in its gear (after Player.tsx put it at the feet, turned to `yaw`). */
    pose(rig: { show(g: '' | Gear, open: number): void; pose(f: import('three').Group, yaw: number, pitch: number, roll: number, g: '' | Gear): void }, figure: import('three').Group, yaw: number) {
        const f = this.flight;
        rig.show(this.gear, f ? f.open : 0);
        if (!f) { rig.pose(figure, yaw, 0, 0, ''); return; }
        const bank = bankOf(f) * f.open;
        if (f.gear === 'wings') rig.pose(figure, yaw, (-Math.PI / 2 + f.path) * Math.min(1, f.open * 1.5), bank, 'wings');
        else rig.pose(figure, yaw, 0, bank * 0.6, 'chute');
    }

    /** The camera in the lift: true when it took it (and the figure isn't drawn). */
    liftCam(cam: { position: { set(x: number, y: number, z: number): void }; rotation: { set(x: number, y: number, z: number, o: 'YXZ'): void } }) {
        if (!this.ride || !this.view.ride) return false;
        const c = liftCamera(this.view.p, this.cam);
        cam.position.set(c.x, c.y, c.z);
        cam.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
        return true;
    }

    /** The third-person camera while flying: how far behind, how high it looks (`up`), and how much
     *  higher than that it rides (`over`: on wings it looks down on them, else they are a line). */
    flightCam(): { dist: number; up: number; over: number } | null {
        const f = this.flight;
        if (!f) return null;
        return f.gear === 'chute' ? { dist: 4.5 + 5.5 * f.open, up: 1.5 + 2.8 * f.open, over: 0 } : { dist: 6.5, up: 1.5 - 0.6 * f.open, over: 2.4 * f.open };
    }

    /** The HUD, a few times a second. */
    show(b: PlayerBody) {
        const f = this.flight, lift = this.ride ? (this.ride.up ? 'up' : 'down') : '';
        if (glideUi.gear !== this.gear) glideUi.gear = this.gear;
        if (glideUi.flying !== !!f) glideUi.flying = !!f;
        if (glideUi.lift !== lift) glideUi.lift = lift;
        if (this.ride) glideUi.floor = Math.round(this.view.p * 49);
        if (f) {
            const h = heightAt(b.curr.x, b.curr.z);
            glideUi.height = h == null ? 0 : Math.max(0, Math.round(b.curr.y - h));
            glideUi.speed = Math.round(Math.hypot(b.vel.x, b.vel.y, b.vel.z) * 3.6);
        }
        windFor(f ? Math.hypot(b.vel.x, b.vel.y, b.vel.z) : 0);
    }

    // ---- the lift

    private lift(b: PlayerBody, dt: number) {
        const r = this.ride!;
        r.t += dt;
        const v = liftView(r, this.view);
        glideUi.black = v.black;
        if (v.there && !this.placed) {
            this.placed = true;
            const to: Spot = r.up ? ARRIVE : { ...DOOR, y: standAt(DOOR.x, DOOR.z) ?? DOOR.y };
            b.place(to.x, to.y + 0.05, to.z);
            this.onPlaced(to.yaw);
        }
        if (liftDone(r)) { this.ride = null; glideUi.black = 0; }
    }

    // ---- flying

    private fly(b: PlayerBody, s: Stick, dt: number) {
        const f = this.flight!;
        stepFlight(f, s, dt);
        const v = velocity(f, this.vel), w = this.want;
        w.x = v.x * dt; w.y = v.y * dt; w.z = v.z * dt;
        const flags = this.R.QueryFilterFlags.EXCLUDE_SENSORS;
        b.controller.computeColliderMovement(b.collider, w, flags, PLAYER_QUERY_GROUPS);
        const m = b.controller.computedMovement(), p = b.collider.translation();
        let x = p.x + m.x, y = p.y + m.y, z = p.z + m.z;
        const ground = heightAt(x, z);
        const under = ground != null && y - FOOT < ground;
        if (under) y = ground + FOOT;
        b.moveTo(x, y, z, dt);
        const wh = Math.hypot(w.x, w.z), mh = Math.hypot(m.x, m.z);
        const g = b.probe();
        if (under || (g?.n && g.n.ny > 0.55 && v.y <= 0.5) || (w.y < -0.01 && m.y > w.y * 0.3)) this.land(b, f, 1);
        // into a wall or a tree: the gear is gone and they fall
        else if (wh > 0.05 && mh < wh * 0.35 && f.open > 0.5) this.land(b, f, 0);
    }

    /** Down: on the feet (`kept` of the speed runs on) or off a wall. Either way the gear is spent. */
    private land(b: PlayerBody, f: Flight, kept: number) {
        const v = this.vel, k = kept * (f.gear === 'chute' ? 0.35 : 0.25);
        b.reset();
        b.motor.vx = v.x * k; b.motor.vz = v.z * k;
        b.motor.vy = kept ? 0 : Math.min(0, v.y);
        if (kept) b.impact = Math.max(0, -v.y) + (f.gear === 'wings' ? Math.hypot(v.x, v.z) * 0.15 : 0);
        this.flight = null;
        this.gear = '';
    }

    /** How far below the feet the nearest thing is (m, at most a little past CLEAR). */
    private below(b: PlayerBody) {
        const p = b.collider.translation();
        const ray = new this.R.Ray({ x: p.x, y: p.y - FOOT + 0.05, z: p.z }, this.down);
        const hit = this.world.castRay(ray, CLEAR + 1, true, this.R.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_QUERY_GROUPS, b.collider);
        return hit ? hit.timeOfImpact : CLEAR + 1;
    }
}

/** The way the body is going, or else facing. */
function yawOf(b: PlayerBody, facing: number) {
    const { x, z } = b.vel;
    return Math.hypot(x, z) > 0.5 ? Math.atan2(-x, -z) : facing;
}
