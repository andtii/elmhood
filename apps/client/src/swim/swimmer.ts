// The local player in the water: floating, swimming, diving, jumping in and climbing up on a jetty. The body moves with
// the physics' own controller, so jetties, banks and other people are as solid as on land; only up and down is the
// water's. Run by player/Player.tsx.
import { PLAYER_GRAVITY } from '@elmhood/protocol';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { hopAt } from '../trampoline/bounce.ts';
import { DEEP, DIVE_AT, DIVE_DOWN, DIVE_S, FLOAT, COLD_S, REACH, SWIM_FAST, buoyancy, swims, within, type SwimAnim } from './rules.ts';

type P = { x: number; y: number; z: number };
/** What the swimmer asks of the world. */
export type Lake = {
    /** the water's level at (x, z), null: none; for somebody at the height `y` (a pool's is only for those in its hall) */
    level(x: number, z: number, y: number): number | null;
    /** its bottom */
    ground(x: number, z: number, y: number): number | null;
    /** the nearest place where one can stand; null: not needed (a pool) */
    shore(x: number, z: number, y: number): [number, number] | null;
    /** a jetty's top or a pool's rim close by in the way (dx, dz) one swims, to climb up on; `push`: how long one pushes at it first (s) */
    deck(x: number, z: number, dx: number, dz: number, y: number): (P & { push?: number }) | null;
    /** the top of the jetty straight over (or under) (x, z), null: none */
    over(x: number, z: number): number | null;
    /** the water there is cold */
    cold(x: number, z: number, y: number): boolean;
    /** how much faster a jump from where one stands goes upwards (a springboard's tip) */
    spring?(x: number, y: number, z: number): number;
};
export type SwimIn = { vx: number; vz: number; dive: boolean };

/** How often the shore is looked for (s), and how long one pushes at a jetty before climbing it (s), and the climb (s). */
const LOOK = 0.5, PUSH = 0.25, CLIMB = 0.55;

export class Swimmer {
    on = false;
    /** something for the drawing and the sounds: how hard one hit the water (m/s), until it is read */
    splash = 0;
    /** too far out just now; swimming ashore from the cold */
    far = false; home = false;
    /** how long in cold water (s) */
    chill = 0;
    private under = 0;
    private shore: [number, number] | null = null; private lookIn = 0;
    private push = 0;
    private hop: { a: P; b: P; t: number } | null = null;
    /** in the air over deep water: how one goes in */
    private air: '' | 'swim-dive' | 'swim-bomb' = '';
    private moving = false;
    /** on a springboard's tip a tick ago */
    private spring = 1;

    /** Each tick on foot: into the water, or on the way down to it. True once one swims. */
    walked(b: PlayerBody, w: Lake): boolean {
        const { x, y, z } = b.curr, l = w.level(x, z, y), g = l == null ? null : w.ground(x, z, y);
        // off a springboard's tip: thrown higher
        if (!b.motor.grounded && this.spring > 1 && b.motor.vy > 2) b.motor.vy *= this.spring;
        this.spring = b.motor.grounded ? w.spring?.(x, y, z) ?? 1 : 1;
        if (l != null && this.freed(b, w)) return true;
        if (l == null || g == null || l - g <= DEEP) { this.air = ''; return false; }
        if (swims(false, l - g, l - y)) { this.begin(-b.motor.vy); return true; }
        if (b.motor.grounded || y < l) this.air = '';
        else if (!this.air && y > l + 0.2 && w.over(x, z) == null) this.air = Math.hypot(b.motor.vx, b.motor.vz) > 4 ? 'swim-dive' : 'swim-bomb';
        return false;
    }

    /** In or under a jetty's deck (it was made round somebody who had just landed there, or one came up beneath it): up on top. */
    private freed(b: PlayerBody, w: Lake): boolean {
        const { x, y, z } = b.curr, top = w.over(x, z);
        if (top == null || y > top - 0.1 || y < top - 2.2) return false;
        if (!this.on) this.begin(0.5);
        this.hop = { a: { x, y, z }, b: { x, y: top, z }, t: 0 };
        return true;
    }

    private begin(v: number) {
        this.on = true; this.air = ''; this.under = 0; this.lookIn = 0; this.push = 0; this.chill = 0; this.home = this.far = false; this.shore = null; this.hop = null;
        this.splash = Math.max(0.5, v);
    }

    /** Out of it at once (a jump on the map, flying). */
    stop() { this.on = this.home = this.far = false; this.air = ''; this.under = this.chill = 0; this.hop = null; }

    tick(b: PlayerBody, i: SwimIn, w: Lake, dt: number) {
        const { x, y, z } = b.curr;
        if (this.hop) {
            const h = this.hop;
            h.t += dt;
            const at = hopAt(h.a, h.b, h.t, CLIMB, 0.15);
            b.reset();
            b.moveTo(at.x, at.y + FOOT + 0.04, at.z, dt);
            if (h.t >= CLIMB) { b.reset(); this.stop(); }
            return;
        }
        const l = w.level(x, z, y), g = w.ground(x, z, y);
        if (l == null || g == null || !swims(true, l - g, l - y)) { this.stop(); return; }
        if (this.under <= 0 && this.freed(b, w)) return;
        if ((this.lookIn -= dt) <= 0) { this.lookIn = LOOK; this.shore = w.shore(x, z, y); }
        this.chill = w.cold(x, z, y) ? this.chill + dt : 0;
        if (this.chill > COLD_S && this.shore) this.home = true;

        let { vx, vz } = i;
        if (this.home && this.shore) {
            const dx = this.shore[0] - x, dz = this.shore[1] - z, d = Math.hypot(dx, dz) || 1;
            vx = (dx / d) * SWIM_FAST; vz = (dz / d) * SWIM_FAST;
        }
        const [wx, wz] = within(x, z, vx, vz, this.shore);
        this.far = !!this.shore && Math.hypot(x - this.shore[0], z - this.shore[1]) >= REACH - 1 && (wx !== vx || wz !== vz);
        this.moving = Math.hypot(wx, wz) > 0.2;

        if (i.dive && this.under <= 0 && l - g > DIVE_AT && !this.home) this.under = DIVE_S;
        const down = this.under > 0;
        this.under = Math.max(0, this.under - dt);
        const target = down ? Math.max(g + 0.1, l - DIVE_DOWN) : l - FLOAT;

        // up against a jetty: up on it
        const v = Math.hypot(wx, wz), deck = this.moving && !down ? w.deck(x, z, wx / v, wz / v, y) : null;
        this.push = deck ? this.push + dt : 0;
        if (deck && this.push > (deck.push ?? PUSH) && b.clearAt(deck.x, deck.y, deck.z)) { this.hop = { a: { x, y, z }, b: deck, t: 0 }; this.push = 0; return; }

        // the water carries: the motor's gravity is taken back, and one who does nothing drifts to a stop
        const m = b.motor;
        m.vy = buoyancy(m.vy, y, target, dt) + PLAYER_GRAVITY * dt;
        if (!this.moving) { const k = Math.exp(-1.6 * dt); m.vx *= k; m.vz *= k; }
        b.step(dt, { x: wx, z: wz, jump: false });
        b.impact = 0;
    }

    /** What the others are told, '' when one is neither in the water nor on the way into it. */
    get anim(): SwimAnim | '' {
        if (!this.on) return this.air;
        return this.hop ? 'swim-float' : this.under > 0 ? 'swim-under' : this.moving ? 'swim' : 'swim-float';
    }
}
