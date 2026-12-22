// How one bounces on a trampoline: the mat gives, and throws one up again by itself; a press of Hoppa as one lands
// takes one higher, up to a kind ceiling, and without one it settles to little hops. Tricks are begun only when there
// is time for them before the mat, so nobody ever lands on their head. Heights are of the feet over the mat (m). Pure, tested.
import { TOLD_EARLY, TRICKS, type Trick } from './tricks.ts';

/** Gentler than the player's own gravity: one hangs in the air a little. */
export const G = 9.4;
/** The mat (rad/s of its swing): how long it holds one and how deep it goes (at most `DEEP` m). */
const SWING = 12, DEEP = 0.6;
/** Least and highest hop (m over the mat); the highest one that a press not quite in time, or a held button, takes one to. */
export const LOW = 0.35, TOP = 2.7, GOOD_TOP = 1.9, HELD_TOP = 0.9;
/** A press this long (s) before one touches the mat still counts; from this long before until the mat turns it is perfect. */
const EARLY = 0.28, PERFECT = 0.11;
/** What is left of a hop's height without a press. */
const FADES = 0.8;

export type Hit = '' | 'good' | 'perfect';
export type Input = { /** Hoppa pressed since the last tick, and held */ press: boolean; held: boolean; /** the trick asked for, held or tapped */ trick: Trick | null };
/** What happened in a tick, for the sound and the line on the screen. */
export type Said = { land: boolean; up: Hit | 'plain' | ''; trick: Trick | null };

export class Bounce {
    /** The feet over the mat (m; under 0: down in it), and the speed up (m/s). */
    y: number; v: number;
    /** The hop we are in: its height, and the best so far. */
    height = 0; best = 0;
    /** The trick we are in, and for how long (s). */
    trick: Trick | null = null;
    private t = 0;
    /** In the mat: how fast we came into it (m/s), the seconds since, and how fast it throws us up. */
    private hold: { v: number; t: number; up: number } | null = null;
    /** Seconds since the last press, presses since we left the mat, a trick asked for that waits for its hop. */
    private pressed = 9; private presses = 0;
    private waits: Trick | null = null;
    private asked: Trick | null = null;
    private hit: Hit = '';
    readonly said: Said = { land: false, up: '', trick: null };

    constructor(y: number, v: number) { this.y = y; this.v = v; }

    /** Down in the mat now. */
    get inMat() { return !!this.hold; }
    /** What others are told we do (tricks.ts animOf). */
    get told(): Trick | null {
        if (!this.trick) return null;
        const left = TRICKS[this.trick].time - this.t;
        return left > TOLD_EARLY || this.next() === this.trick ? this.trick : null;
    }

    /** Seconds until the feet are at the mat again. */
    private left() { return this.hold ? 0 : (this.v + Math.sqrt(Math.max(0, this.v * this.v + 2 * G * this.y))) / G; }
    /** The trick that follows the one we are in, if there is time for it. */
    private next() { const n = this.waits; return n && this.trick && this.left() - (TRICKS[this.trick].time - this.t) > TRICKS[n].time ? n : null; }

    tick(dt: number, i: Input): Said {
        const s = this.said;
        s.land = false; s.up = ''; s.trick = null;
        this.pressed += dt;
        if (i.press) { this.pressed = 0; this.presses++; }
        // a tap waits for the hop it has time in; held, it is asked for again and again
        if (i.trick !== this.asked) { this.asked = i.trick; if (i.trick) this.waits = i.trick; }
        else if (i.trick && !this.waits) this.waits = i.trick;

        if (this.hold) this.inside(dt, i, s);
        else {
            this.v -= G * dt;
            this.y += this.v * dt;
            if (this.y <= 0 && this.v < 0) {
                this.y = 0;
                this.hold = { v: -this.v, t: 0, up: 0 };
                this.hit = this.pressed < PERFECT ? 'perfect' : this.pressed < EARLY ? 'good' : '';
                s.land = true;
            }
        }
        this.turn(dt, s);
        return s;
    }

    /** In the mat: down as we came, and up as it throws us. */
    private inside(dt: number, i: Input, s: Said) {
        const h = this.hold!, deep = Math.min(DEEP, h.v / SWING), down = (Math.PI / 2) * (deep / h.v);
        h.t += dt;
        if (!h.up) {
            if (i.press && !this.hit) this.hit = 'perfect';
            if (h.t < down) { const a = (h.t / down) * Math.PI / 2; this.y = -deep * Math.sin(a); this.v = -h.v * Math.cos(a); return; }
            h.up = Math.sqrt(2 * G * this.after(i.held));
            h.t -= down;
        }
        // (late, on the way up: a little is better than nothing)
        const up = (Math.PI / 2) * (deep / h.up), a = (h.t / up) * Math.PI / 2;
        if (h.t < up) { this.y = -deep * Math.cos(a); this.v = h.up * Math.sin(a); return; }
        this.y = 0; this.v = h.up;
        this.height = (h.up * h.up) / (2 * G);
        this.best = Math.max(this.best, this.height);
        s.up = this.hit || 'plain';
        this.hold = null; this.hit = ''; this.presses = 0; this.pressed = 9;
    }

    /** How high the next hop goes, by the press for it. */
    private after(held: boolean) {
        const h = (this.hold!.v ** 2) / (2 * G);
        // hammering the button is no timing: it goes as a press that was nearly in time
        if (this.hit === 'perfect' && this.presses > 2) this.hit = 'good';
        const to = this.hit === 'perfect' ? Math.min(TOP, h + 0.5) : this.hit === 'good' ? Math.min(GOOD_TOP, h + 0.28) : held ? Math.min(HELD_TOP, h + 0.15) : 0;
        return Math.max(LOW, h * FADES, to);
    }

    private turn(dt: number, s: Said) {
        if (this.trick) {
            const n = this.next(), { time } = TRICKS[this.trick];
            this.t += dt;
            if (this.t < time) return;
            this.t = n ? this.t - time : 0;
            this.trick = n;
            if (n) { this.waits = null; s.trick = n; }
        }
        // (from a little up from the mat, so the feet are clear of it)
        if (!this.trick && this.waits && !this.hold && this.y > 0.08 && this.left() > TRICKS[this.waits].time + 0.04) {
            this.trick = s.trick = this.waits;
            this.waits = null;
            this.t = 0;
        }
    }
}

/** A hop from `a` to `b` in `time` s (onto the trampoline, down from it): where at `t`, `over` m above the higher of the two. */
export function hopAt(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, t: number, time: number, over: number) {
    const u = Math.max(0, Math.min(1, t / time)), top = Math.max(a.y, b.y) + over;
    // the parabola through both ends that just touches the top
    const p = Math.sqrt(top - a.y), q = Math.sqrt(top - b.y), k = u * (p + q) - p;
    return { x: a.x + (b.x - a.x) * u, y: top - k * k, z: a.z + (b.z - a.z) * u };
}
