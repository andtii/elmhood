// Älmhults flygfält: its grass strip as the map has it (it is mown by town/mown.gen.json, from the same map), how the ground runs along
// it, and what stands there. Pure, tested on the strip and on the ground as the game draws it (field.test.ts).

/** The strip's two ends (the middle line; world x, z), how long it is and half how wide (m). */
export const A = { x: 1871.5, z: -2117.4 }, B = { x: 2135, z: -2661.2 };
export const LONG = Math.hypot(B.x - A.x, B.z - A.z), HALF = 15;
/** Along it, and across it to the east. */
export const U = { x: (B.x - A.x) / LONG, z: (B.z - A.z) / LONG }, E = { x: -U.z, z: U.x };
/** The place `s` m along the strip from its south end, `w` m east of its middle. */
export const onStrip = (s: number, w = 0) => ({ x: A.x + U.x * s + E.x * w, z: A.z + U.z * s + E.z * w });

/** The ground every 20 m from the south end: at the west edge, the middle and the east edge. Written down, for it must be known where no tile is loaded. */
const STEP = 20;
const GROUND: readonly (readonly [number, number, number])[] = [
[144.9, 145.3, 145.5], [145.2, 145.5, 145.2], [145.4, 145.5, 145.4], [145.4, 145.7, 145.5], [145.4, 145.7, 145.6], [145.5, 145.8, 145.9], [145.7, 146, 146], [146.1, 146.3, 146.3],
    [146.5, 146.7, 146.7], [146.8, 146.9, 146.9], [147, 147.1, 147], [147.1, 147.1, 147.2], [147.2, 147.2, 147.3], [147.1, 147.2, 147.2], [147, 147.1, 147], [147.1, 147.2, 147.1],
    [147.2, 147.2, 147.1], [147.2, 147.3, 147.2], [147.3, 147.3, 147.2], [147.3, 147.3, 147.2], [147.4, 147.3, 147.2], [147.2, 147.2, 147], [147, 146.9, 146.7], [146.7, 146.7, 146.5],
    [146.6, 146.5, 146.3], [146.5, 146.4, 146.2], [146.5, 146.4, 146], [146.4, 146.2, 145.7], [146.1, 145.8, 145.4], [145.7, 145.6, 145.3], [145.4, 145.3, 145.1],
];
/** The ground there (m over the sea), to some 15 cm; beyond its ends as at them. */
export function stripGround(s: number, w = 0): number {
    const u = Math.max(0, Math.min(GROUND.length - 1.0001, s / STEP)), i = Math.floor(u), v = Math.max(-1, Math.min(1, w / HALF)) + 1, j = Math.min(1, Math.floor(v));
    const at = (k: number) => GROUND[k]![j]! + (GROUND[k]![j + 1]! - GROUND[k]![j]!) * (v - j);
    return at(i) + (at(i + 1) - at(i)) * (u - i);
}

/** The white markers along both edges, and the orange ones across the ends: [s, w, orange]. */
export const MARKERS: readonly (readonly [number, number, boolean])[] = [
    ...Array.from({ length: 11 }, (_, i) => (i * LONG) / 10).flatMap((s) => [[s, -HALF - 0.8, false], [s, HALF + 0.8, false]] as const),
    ...[-2.5, LONG + 2.5].flatMap((s) => [-10, -5, 5, 10].map((w) => [s, w, true] as const)),
];
/** The windsock's mast, clear of the strip and the hangars. */
export const SOCK = { ...onStrip(300, -27), high: 6 };
