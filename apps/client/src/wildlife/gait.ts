// How an animal's four legs go (pure, tested). A hoof that is down stays where it was put while the body goes
// on over it, as a figure's foot does (kuller/stride.ts): walking they are put down one by one, trotting in
// diagonal pairs, bounding the hind pair pushes off and the fore pair lands.
import { forward } from '../kuller/stride.ts';

/** For the mountain's beasts, whose legs have knees (berget/view/beasts.ts): leg `i`'s swing (radians, + forwards): 0 left fore, 1 right fore, 2 left hind, 3 right hind; `ph` the
 *  stride's phase, `amp` how far they swing. `bounding`: the fore pair, then the hind pair; else diagonal pairs. */
export function legSwing(i: number, ph: number, amp: number, bounding: boolean): number {
    const off = bounding ? (i < 2 ? 0 : 0.5) + (i % 2) * 0.08 : i === 0 ? 0.25 : i === 1 ? 0.75 : i === 2 ? 0 : 0.5;
    return amp * Math.sin(ph + off * Math.PI * 2);
}

export type Gait = 'walk' | 'trot' | 'bound';
/** Of a stride each hoof is down at most this much; where in it left fore, right fore, left hind and right hind are when the stride begins; how high they are lifted (of the leg). */
const GAITS: Record<Gait, { down: number; at: readonly [number, number, number, number]; lift: number }> = {
    walk: { down: 0.62, at: [0.75, 0.25, 0, 0.5], lift: 0.1 },
    trot: { down: 0.45, at: [0, 0.5, 0.5, 0], lift: 0.16 },
    bound: { down: 0.27, at: [0, 0.06, 0.5, 0.56], lift: 0.2 },
};
/** How far the body goes on over a hoof while it is down, at most (of the leg). */
const REACH = 1.1;
/** The way a leg stands: turned so (radians, + forwards), its top moved up so much. */
export type Step = { turn: number; up: number };

/** Leg `i` (left fore, right fore, left hind, right hind), `len` long, `phase` strides of `stride` into the gait; `much` 0: standing .. 1. Written into `out`. */
export function stepAt(gait: Gait, i: number, phase: number, len: number, stride: number, much: number, out: Step): Step {
    const g = GAITS[gait], down = Math.min(g.down, REACH * len / stride), half = stride * down / 2, a = phase + g.at[i]!, p = a - Math.floor(a);
    let x: number, up = 0;
    if (p < down) x = half * (1 - 2 * p / down);
    else {
        const q = (p - down) / (1 - down), s = Math.sin(Math.PI * q);
        x = half * forward(q, Math.min(1.1, (1 - down) / down));
        up = g.lift * len * s * s;
    }
    out.turn = Math.asin(Math.max(-0.9, Math.min(0.9, x * much / len)));
    out.up = len * (Math.cos(out.turn) - 1) + up * much;
    return out;
}

/** How a body goes with its legs in a bound: up in the leap after the hind legs have pushed off (0..1), and its nose up before it and down for the landing (−1..1). */
export function leap(phase: number): number {
    const off = Math.abs(phase - Math.floor(phase) - 0.855);
    return off < 0.156 ? Math.cos(1.6 * 2 * Math.PI * off) ** 2 : 0;
}
export const rock = (phase: number) => Math.cos(2 * Math.PI * (phase - 0.7));
