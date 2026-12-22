// One of a load test's players: where it goes and what it does, a step at a time, and what a real
// page would send of it (docs/design/load-test.md). Pure and the same for the same seed: no clock, no
// socket.
import { wrapAngle } from '../../protocol/src/angle.ts';
import { BIKE_CRUISE, JUMP_SPEED, PLAYER_GRAVITY, RUN_SPEED, WALK_SPEED } from '../../protocol/src/limits.ts';
import type { ClientMessage, EntityState } from '../../protocol/src/messages.ts';
import { DRIVE_ANIM } from '../../protocol/src/drive.ts';
import { playerAt } from '../../protocol/src/playerState.ts';
import { seededRandom } from '../../protocol/src/look.ts';
import type { Net, Router } from '../../walk/src/net.ts';
import { layPath, pathAt, type Path, type Spot } from '../../walk/src/walk.ts';
import { round, type LoadTown, type StandingBike } from './town.ts';

/** Of the players: how many ride a bicycle, jump about (about every JUMP_AFTER s), and leave and come back. */
export const MIX = { riders: 0.1, jumpers: 0.2, leavers: 0.05 } as const;
/** Of every so many players one drives a taxi, while there are any in the rank (all over town only); how fast (m/s: what one gets to between the bends), and how far they go. */
const DRIVES_EVERY = 8, DRIVE = 11, FARE = 1500;
const JUMP_AFTER = 120, LEAVE_AFTER = [60, 180] as const, AWAY = [10, 20] as const;
/** The farthest the next place one walks to lies (m), and how far a rider goes. */
const STROLL = 250, TRIP = 600;

/** The ways players find, with the routers' work arrays: shared by those of one group. */
export type Ways = { town: LoadTown; walk: Router; ride: Router };
/** Where to keep to: null all over town. */
export type Around = { x: number; z: number; r: number } | null;
/** `away`: leave the game, and come back after so many seconds. */
export type Step = { send: ClientMessage[]; away?: number };

export class TestPlayer {
    private rnd: () => number;
    private net: Net;
    private router: Router;
    /** the points it goes between */
    private points: readonly number[];
    private bike: StandingBike | null = null;
    /** what it rides is a taxi */
    private taxi = false;
    private riding = false;
    private at: number;
    private path: Path | null = null;
    private goal: number;
    private s = 0;
    private back = false;
    private speed = WALK_SPEED;
    private still = 0;
    private waving = 0;
    /** s since the take-off, -1: on the ground */
    private air = -1;
    private jumpIn = Infinity;
    private leaveIn = Infinity;
    private fresh = true;
    private o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: 0 };
    private yaw = 0;

    /** `i`: which one it is, so that no two want the same bicycle. */
    constructor(seed: string, ways: Ways, around: Around, i = 0) {
        const r = this.rnd = seededRandom(`load ${seed}`), { town } = ways;
        const near = around ? town.bikes.filter((b) => Math.hypot(b[1] - around.x, b[3] - around.z) < Math.max(around.r, 150)) : town.bikes;
        if (r() < MIX.riders && near.length) this.bike = near[i % near.length]!;
        const cab = around || i % DRIVES_EVERY !== DRIVES_EVERY - 1 ? undefined : town.taxis[Math.floor(i / DRIVES_EVERY)];
        if (cab) { this.bike = cab; this.taxi = true; }
        this.net = this.bike ? town.ride : town.walk;
        this.router = this.bike ? ways.ride : ways.walk;
        const all = this.bike ? town.main.ride : town.main.walk;
        this.points = around ? round(this.net, all, around.x, around.z, this.bike ? Math.max(around.r, 150) : around.r) : all;
        this.at = this.goal = this.bike ? this.bike[4] : this.any();
        if (r() < MIX.jumpers && !this.bike) this.jumpIn = this.between(0.5 * JUMP_AFTER, 1.5 * JUMP_AFTER);
        if (r() < MIX.leavers) this.leaveIn = this.between(...LEAVE_AFTER);
        this.still = this.between(0, 4);
        this.stand();
    }

    private between(a: number, b: number) { return a + (b - a) * this.rnd(); }
    private any() { return this.points[Math.floor(this.rnd() * this.points.length)]!; }

    /** At the point it is at, on no way. */
    private stand() {
        this.path = null;
        const { net, at, o } = this;
        o.x = net.x[at]!; o.z = net.z[at]!; o.y = net.y[at]!;
    }

    /** Somewhere to go: near enough to walk, if there is such a place. */
    private setOut() {
        const { net, at } = this, far = this.taxi ? FARE : this.bike ? TRIP : STROLL;
        for (let i = 0; i < 40; i++) {
            const v = this.any();
            if (v === at || Math.hypot(net.x[v]! - net.x[at]!, net.z[v]! - net.z[at]!) > far) continue;
            const route = this.router.route(at, v);
            if (!route || route.length < 2) continue;
            this.path = layPath(net, this.router, route, 0);
            if (this.path.len < 1) { this.path = null; continue; }
            this.goal = v;
            this.s = 0;
            this.back = false;
            this.speed = this.taxi ? DRIVE : this.bike ? BIKE_CRUISE : this.rnd() < 0.3 ? RUN_SPEED : WALK_SPEED;
            return;
        }
        this.still = 2;
    }

    /** Back in after it was away: where it was, as a page opened again. */
    again() {
        this.fresh = true;
        this.riding = false;
        this.leaveIn = this.between(...LEAVE_AFTER);
    }

    /** `dt` seconds on: what its page sends now. */
    step(dt: number): Step {
        const { o, rnd } = this, send: ClientMessage[] = [];
        this.leaveIn -= dt;
        if (this.leaveIn <= 0) return { send, away: this.between(...AWAY) };
        this.jumpIn -= dt;
        if (this.jumpIn <= 0 && this.air < 0) {
            // as from the map: somewhere else at once
            this.jumpIn = this.between(0.5 * JUMP_AFTER, 1.5 * JUMP_AFTER);
            this.at = this.any();
            this.stand();
            this.still = this.between(1, 4);
            return { send: [{ type: 'teleport', state: this.state(0, 0, 'idle') }] };
        }
        let v = 0;
        this.waving -= dt;
        if (this.still > 0) {
            this.still -= dt;
            if (this.still <= 0) this.setOut();
        } else if (this.path) {
            v = this.speed;
            this.s += (this.back ? -v : v) * dt;
            // turns round now and then, and goes back to where it came from
            if (!this.back && rnd() < dt / 60) this.back = true;
            const over = this.back ? this.s <= 0 : this.s >= this.path.len;
            this.s = Math.max(0, Math.min(this.path.len, this.s));
            pathAt(this.path, this.s, o);
            this.turn(o.yaw + (this.back ? Math.PI : 0), dt);
            if (over) {
                if (!this.back) this.at = this.goal;
                this.stand();
                v = 0;
                this.still = this.between(2, 20);
                if (rnd() < 0.3) this.waving = 2;
            } else if (!this.bike && this.air < 0 && rnd() < dt / 20) this.air = 0;
        } else this.setOut();
        let up = 0, vy = 0;
        if (this.air >= 0) {
            this.air += dt;
            up = JUMP_SPEED * this.air - PLAYER_GRAVITY / 2 * this.air ** 2;
            vy = JUMP_SPEED - PLAYER_GRAVITY * this.air;
            if (up <= 0) { up = 0; vy = 0; this.air = -1; }
        }
        // on a bicycle a page says 'idle': the server knows who rides; in a taxi that it drives
        const anim = this.taxi && this.riding ? DRIVE_ANIM : this.bike ? 'idle' : v > 5 ? 'run' : v > 0 ? 'walk' : this.waving > 0 ? 'wave' : 'idle';
        send.push({ type: 'state', state: this.state(v, vy, anim, up) });
        if (this.bike && !this.riding && !this.fresh) {
            this.riding = true;
            const [id, x, y, z] = this.bike;
            send.push({ type: 'bike', action: 'take', bike: id, slot: 0, x, y, z, yaw: 0 });
        }
        this.fresh = false;
        return { send };
    }

    private turn(to: number, dt: number) {
        const d = wrapAngle(to - this.yaw);
        this.yaw += Math.abs(d) < 8 * dt ? d : Math.sign(d) * 8 * dt;
    }

    private state(v: number, vy: number, anim: string, up = 0): EntityState {
        const { o } = this, way = o.yaw + (this.back ? Math.PI : 0);
        return playerAt(o.x, o.y + up, o.z, this.yaw, v ? -Math.sin(way) * v : 0, vy, v ? -Math.cos(way) * v : 0, anim);
    }
}
