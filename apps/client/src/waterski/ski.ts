// Water skiing, the sums: up out of the water by oneself, a pendulum on the rope, the hop over the boat's wake, a
// somersault or a spin in the air, a fall that hurts nobody, and the boat back for one. Pure, tested in ski.test.ts.
import { TRICKS, TOLD_EARLY, type Trick } from '../trampoline/tricks.ts';
import { SKI, SKI_WAIT } from './anim.ts';
import { along, boatOf, ROPE, towAt, newTow, wrapped, type Tow } from './track.ts';

/** The boat, slower and faster (m/s), how soon it gets there (m/s²), and slower while the lead lasts. */
export const CRUISE = 12, QUICK = 15.5;
const PULL = 4.5, EASE = 6;
/** The swing: how hard the skis bite, what brings one back in, and what stills it. Farthest out (rad off straight behind). */
const BITE = 2.6, BACK = 2.4, STILL = 1.7;
export const WIDEST = 1.0;
/** The wake: how far off the middle its two ridges are, how wide and high (m). */
export const RIDGE = 2.1, RIDGE_W = 0.55, RIDGE_H = 0.3;
/** In the air one falls a little gently (m/s²); a press this long before the ridge still counts (s). */
export const G = 8, EARLY = 0.35;
/** Feet under the surface while one waits in the water (m), and at which speeds one comes up out of it (m/s). */
export const SUNK = 0.95;
const UP_FROM = 2.5, UP_AT = 7;
/** After a fall the boat is back after so long (s). Nobody doing anything for so long is put on the jetty (s). */
export const BACK_IN = 2.6, IDLE = 75;
/** A trick this near done as one lands is landed. */
const DONE = 0.8;

export type SkiIn = { /** -1 left .. 1 right */ steer: number; fast: boolean; jump: boolean; /** a flip or spin asked for, while held */ trick: Trick | null; /** at most so fast (m/s): what is in the boat's way */ most: number };
export type SkiSaid = '' | 'up' | 'hop' | 'trick' | 'land' | 'fall';

/** How high the wake stands `d` m off the boat's middle line. */
export const wakeAt = (d: number) => RIDGE_H * (Math.exp(-(((d - RIDGE) / RIDGE_W) ** 2)) + Math.exp(-(((d + RIDGE) / RIDGE_W) ** 2)));

export class Ski {
    /** where the boat is on its way (track.ts), and its speed (m/s) */
    i: number; v = 0;
    /** off straight behind the boat (rad, + to its right), and how fast that changes */
    a = 0; w = 0;
    /** the feet over the lake (m), and up (m/s) */
    y = -SUNK; vy = 0;
    /** in the air; fallen, for so long (s; -1: no) */
    air = false; fell = -1;
    trick: Trick | null = null; private t = 0;
    /** the last trick done, for the line on the screen; how many in the air */
    done: Trick[] = [];
    idle = 0;
    readonly tow: Tow = newTow();
    x = 0; z = 0; yaw = 0;
    private press = 9; private fresh = false; private d = 0;

    constructor(x: number, z: number) {
        this.i = Math.max(0, boatOf(x, z)); towAt(this.i, this.tow); this.place(); this.x = x; this.z = z;
    }

    private place() {
        const { tx, tz, yaw } = this.tow, s = Math.sin(yaw + this.a), c = Math.cos(yaw + this.a);
        // straight behind is (sin, cos) of the boat's yaw; to its right is the other way round
        this.x = tx + s * ROPE; this.z = tz + c * ROPE;
        this.yaw = Math.atan2(-(tx - this.x), -(tz - this.z));
    }
    /** Up on the skis. */
    get up() { return this.fell < 0 && this.v >= UP_AT - 0.5; }
    /** Off the boat's middle line (m, + right). */
    get off() { return Math.sin(this.a) * ROPE; }

    tick(dt: number, inp: SkiIn): SkiSaid {
        let said: SkiSaid = '';
        this.press = inp.jump ? 0 : this.press + dt;
        this.idle = inp.jump || inp.trick || Math.abs(inp.steer) > 0.2 ? 0 : this.idle + dt;
        if (this.fell >= 0) {
            this.fell += dt;
            // the boat slows and comes back to where the rope is tight; then it goes again
            this.v = Math.max(0, this.v - EASE * dt);
            this.y += (-SUNK - this.y) * Math.min(1, dt * 5);
            if (this.fell > BACK_IN) { this.fell = -1; this.v = 0; this.a = Math.max(-0.5, Math.min(0.5, this.a)); }
            return '';
        }
        const was = this.v < UP_AT - 0.5, most = Math.min(inp.fast ? QUICK : CRUISE, inp.most);
        this.v += Math.max(-EASE * dt, Math.min(PULL * dt, most - this.v));
        const yaw0 = this.tow.yaw;
        this.i = wrapped(this.i + along(this.i, this.v * dt)); towAt(this.i, this.tow);
        const turned = Math.atan2(Math.sin(this.tow.yaw - yaw0), Math.cos(this.tow.yaw - yaw0));
        const go = Math.min(1, this.v / CRUISE), bite = this.air ? 0.15 : 1;
        // the rope keeps its way in the world as the boat turns, and swings in again
        this.a -= turned;
        this.w += (inp.steer * BITE * go * bite - BACK * go * go * Math.sin(this.a) - STILL * (this.air ? 0.2 : 1) * this.w) * dt;
        this.a += this.w * dt;
        if (Math.abs(this.a) > WIDEST) { this.a = Math.sign(this.a) * WIDEST; this.w = 0; }
        this.place();
        const d = this.off, side = Math.abs(d - this.d) / dt, over = this.d === 0 ? false : (Math.abs(this.d) - RIDGE) * (Math.abs(d) - RIDGE) <= 0;
        this.d = d || 1e-9;
        if (was && this.up) said = 'up';

        if (this.air) {
            this.vy -= G * dt; this.y += this.vy * dt;
            // a trick is asked for in the air: what was held to steer over the wake is let go first
            if (!inp.trick) this.fresh = true;
            if (this.trick) {
                this.t += dt;
                if (this.t >= TRICKS[this.trick].time) { this.done.push(this.trick); this.trick = null; said = 'trick'; }
            }
            if (!this.trick && inp.trick && this.fresh && this.left() > TRICKS[inp.trick].time * 0.45) { this.trick = inp.trick; this.t = 0; }
            if (this.y <= wakeAt(d) && this.vy < 0) {
                this.air = false; this.y = wakeAt(d); this.vy = 0;
                if (this.trick && this.t < TRICKS[this.trick].time * DONE) { this.trick = null; return this.fall(); }
                if (this.trick) { this.done.push(this.trick); this.trick = null; }
                said = 'land';
            }
            return said;
        }
        const rise = Math.max(0, Math.min(1, (this.v - UP_FROM) / (UP_AT - UP_FROM))), on = -SUNK * (1 - rise * rise * (3 - 2 * rise)) + wakeAt(d) * rise;
        this.y += (on - this.y) * Math.min(1, dt * 14);
        if (!this.up) return said;
        const pressed = this.press < EARLY, near = Math.abs(Math.abs(d) - RIDGE) < RIDGE_W * 1.4;
        if (over && side > 2) return this.hop(pressed ? 3.6 + 0.3 * side : 0.32 * side);
        if (inp.jump && !near) return this.hop(2.9);
        if (pressed && near && side < 2) return this.hop(3.6);
        return said;
    }

    private hop(v: number): SkiSaid {
        this.air = true; this.vy = Math.min(6.2, v); this.press = 9; this.fresh = false; this.done = [];
        return 'hop';
    }
    /** Seconds until the water. */
    private left() { return (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * G * this.y))) / G; }
    /** Into the water; the boat comes back. */
    fall(): SkiSaid { this.fell = 0; this.air = false; this.trick = null; this.vy = 0; this.w = 0; this.done = []; return 'fall'; }

    /** What the others are told. */
    get anim(): string {
        if (this.fell >= 0 || this.v < UP_FROM + 1) return SKI_WAIT;
        const t = this.trick && TRICKS[this.trick].time - this.t > TOLD_EARLY ? this.trick : null;
        return t ? `${SKI}-${t}` : SKI;
    }
}

/** At most how fast (m/s) a boat at `i` may go for those in its way: people at `them` ahead of it on its way, in the water or
 *  behind boats of their own. It keeps its distance, and stops for one who lies still. */
export function mostFor(i: number, them: readonly { x: number; z: number }[], out = Infinity): number {
    for (const p of them) {
        const { x, z, yaw } = towAt(i, look), dx = p.x - x, dz = p.z - z, ahead = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
        if (ahead > 0 && ahead < 45 && side < 7 + ahead * 0.15) out = Math.min(out, Math.max(0, (ahead - 12) * 0.5));
    }
    return out;
}
const look = newTow();
