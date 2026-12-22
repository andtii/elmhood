import type { LocalFrame } from '../hand.ts';

/** A pitched roof's slope: walls at v = ±W with their tops at `eave`, the ridge (v = 0) `h` higher. */
export type Slope = { W: number; h: number; eave: number };

/** Points on the slope on `side` of a roof whose ridge runs along the frame's u: `d` metres in from the wall (as seen from above),
 *  `lift` over the slope; the way it faces, and how much shorter a metre up it is seen from above. */
export function onSlope(f: LocalFrame, r: Slope, side: -1 | 1) {
    const k = r.h / r.W;
    return { k, cos: 1 / Math.hypot(1, k), n: f.N(0, side * k, 1), at: (u: number, d: number, lift: number) => f.P(u, side * (r.W - d), r.eave + d * k + lift) };
}
