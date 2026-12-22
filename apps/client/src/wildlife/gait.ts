// How an animal's four legs go (pure, tested).

/** Leg `i`'s swing (radians, + forwards): 0 left fore, 1 right fore, 2 left hind, 3 right hind; `ph` the
 *  stride's phase, `amp` how far they swing. `bounding`: the fore pair, then the hind pair; else diagonal pairs. */
export function legSwing(i: number, ph: number, amp: number, bounding: boolean): number {
    const off = bounding ? (i < 2 ? 0 : 0.5) + (i % 2) * 0.08 : i === 0 ? 0.25 : i === 1 ? 0.75 : i === 2 ? 0 : 0.5;
    return amp * Math.sin(ph + off * Math.PI * 2);
}
