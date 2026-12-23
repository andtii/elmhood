// How a playground's swing goes: a weight on a chain, that whoever sits on it pumps higher or brakes; where its seat is and how they lean;
// and the hop off it. Anybody can: held forward it goes higher by itself, each time it goes either way. Pure, tested.
import { SWING } from '@elmhood/town-kit';
import { SIT_TOP } from '../seats/types.ts';

/** From the beam to the seat's top, and to the feet of who sits there (m): the figure leans as the chains do. */
export const CHAIN = SWING.beam - SWING.seat, FEET = CHAIN + SIT_TOP;
/** As high as it goes (radians from straight down), and how hard pumping, the air and braking take it. */
export const HIGHEST = 1.0, PUMP = 0.42, AIR = 0.03, BRAKE = 1.5;
/** Gravity over the length to the middle of who sits there (1/s²). */
const PULL = 9.81 / 1.75;
/** So near still it is still (radians, radians a second), and slow enough to get off. */
const STILL = 0.004, SLOW = 0.12;

export type P3 = { x: number; y: number; z: number };
/** One swing: the middle of its beam over its seat, and the way who sits on it looks (as `me.yaw`). */
export type Hung = P3 & { yaw: number };

export class Swing {
    /** How far out (radians, over 0: ahead of who sits there), and how fast. */
    a = 0; v = 0;

    /** As high as it would go from here if nothing took from it (radians). */
    get high() { return Math.acos(Math.max(-1, Math.cos(this.a) - (this.v * this.v) / (2 * PULL))); }

    /** `ahead`: -1..1, forward to go higher, back to brake. Says when it turns. */
    tick(dt: number, ahead: number): boolean {
        const was = this.v, pump = Math.max(0, ahead), brake = Math.max(0, -ahead);
        // a foot in the ground to begin with
        if (pump > 0.3 && this.high < 0.05) this.v += 0.35 * (this.v < 0 ? -1 : 1);
        this.v += (-PULL * Math.sin(this.a) + Math.sign(this.v) * PUMP * pump * Math.max(0, 1 - this.high / HIGHEST) - (AIR + BRAKE * brake) * this.v) * dt;
        this.a += this.v * dt;
        if (!pump && this.high < STILL) this.a = this.v = 0;
        return was * this.v < 0;
    }

    /** Slow enough to stand up from. */
    get slow() { return this.high < SLOW; }
}

/** Where the point `down` metres along the chains is, with the swing out by `a`. */
export function along(h: Hung, a: number, down: number): P3 {
    const out = Math.sin(a) * down;
    return { x: h.x - Math.sin(h.yaw) * out, y: h.y - Math.cos(a) * down, z: h.z - Math.cos(h.yaw) * out };
}
/** How far out somebody is whose feet are at `p`. */
export const outOf = (h: Hung, p: P3) => Math.atan2(-Math.sin(h.yaw) * (p.x - h.x) - Math.cos(h.yaw) * (p.z - h.z), Math.max(0.2, h.y - p.y));

/** A leap from a swing `a` out at `v`: how far ahead of where it hangs one comes down (m), farther the higher and faster. */
export const leapTo = (a: number, v: number) => Math.min(3.6, Math.max(0.9, Math.sin(a) * CHAIN + 0.9 + Math.max(0, v) * 0.9));
