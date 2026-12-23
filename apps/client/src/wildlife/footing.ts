// How a four-legged animal stands on ground that isn't level: the body goes by the ground under all four hooves, and each leg is as much
// further out or in as its own hoof needs. Pure, tested.

/** The body's height at its middle, its pitch along and its roll across it (radians, as rotations about x and z of a body that looks along −z), and
 *  how far each hoof has to go from where the body holds it (m, up). */
export type Footing = { y: number; pitch: number; roll: number; up: [number, number, number, number] };
export const newFooting = (): Footing => ({ y: 0, pitch: 0, roll: 0, up: [0, 0, 0, 0] });

/** The body leans across so much of a slope across it: the legs take the rest, as an animal keeps upright. */
const LEANS = 0.45;

/** `h`: the ground under its left fore, right fore, left hind and right hind hoof; `long` and `wide`: how far apart they are. `most`: a leg gives no more than so much (m). */
export function footing(h: readonly [number, number, number, number], long: number, wide: number, most: number, out: Footing): Footing {
    const [lf, rf, lh, rh] = h, along = (lf + rf - lh - rh) / 2, across = (rf + rh - lf - lh) / 2;
    out.y = (lf + rf + lh + rh) / 4;
    out.pitch = Math.atan2(along, long);
    out.roll = Math.atan2(across * LEANS, wide);
    for (let i = 0; i < 4; i++) {
        const held = out.y + (i < 2 ? along : -along) / 2 + ((i % 2 ? across : -across) * LEANS) / 2;
        out.up[i] = Math.max(-most, Math.min(most, h[i]! - held));
    }
    return out;
}
