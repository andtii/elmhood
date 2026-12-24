// A procedural horse, sturdy as the North Swedish ones, three rigid parts like the deer (model.ts): a round barrel with a broad croup, a strong neck rising from
// the shoulders with its mane, a long head hanging from it, a full tail; one leg used four times. Bay as it is (brown, black mane, tail and shanks); horses.ts
// makes others of it. Standing on y = 0, facing -z, about 1.4 m at the withers.
import { BufferGeometry, Color } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, growing, melted, shank, taper, thighs } from './shapes.ts';
import type { Rig } from './Animals.tsx';

const LEG = 0.78;
export const HORSE_RIG: Rig = {
    neck: { y: 1.16, z: -0.56 },
    legs: [[-0.15, LEG, -0.46], [0.15, LEG, -0.46], [-0.16, LEG, 0.52], [0.16, LEG, 0.52]],
};
const COAT = new Color('#684532'), DARK = new Color('#140a05'), BLACK = new Color('#120e0c'), HOOF = new Color('#3b261a'), NOSE = new Color('#442c1f');   // (all of one hue, so that another coat laid over them leaves none of them blue)
const SHOULDERS: Parameters<typeof ell> = [0.25, 0.34, 0.3, 0, 1.1, -0.42, COAT, 10, 8];

export function horseBody(): BufferGeometry {
    return body([
        ...melted([
            [0.29, 0.34, 0.66, 0, 1.06, 0.03, COAT, 14, 10],     // barrel
            SHOULDERS,
            [0.29, 0.31, 0.34, 0, 1.1, 0.42, COAT, 10, 8],      // croup
            ...thighs(HORSE_RIG.legs, [0.125, 0.28, 0.17], 0.12, COAT, 1.2, 7, 5),
        ], 0.08),
        ell(0.075, 0.4, 0.075, 0, 0.93, 0.84, DARK, 7, 7),    // the tail, full and long
        ell(0.05, 0.09, 0.1, 0, 1.28, 0.76, DARK, 6, 4),                 // where it begins
    ]);
}

/** Neck and head, the neck's base at the origin: up and forward, the head hanging from it. */
export function horseHead(): BufferGeometry {
    const skull: Parameters<typeof ell> = [0.1, 0.135, 0.16, 0, 0.55, -0.6, COAT, 10, 7], inner: Parameters<typeof ell> = [0.25, 0.34, 0.3, 0, -0.06, 0.14, COAT];
    const lean = 0.78, neck = growing(painted(taper(0.185, 0.095, 0.8, 9, true).scale(0.72, 1, 1), COAT).rotateX(-Math.PI + lean * -1), [inner, skull], 0.08);
    // the head made hanging straight ahead, then bent down
    const face = growing(painted(taper(0.105, 0.066, 0.36, 9, true).scale(0.85, 1, 1), COAT).rotateX(0.72).translate(0, 0.53, -0.63), [skull], 0.05);
    return body([
        neck, ell(...skull), face,
        ell(0.07, 0.07, 0.082, 0, 0.255, -0.885, NOSE, 8, 6),
        ell(0.03, 0.36, 0.1, 0, 0, 0, DARK, 7, 6).rotateX(-lean).translate(0, 0.4, -0.24),   // the mane down the back of the neck
        ell(0.035, 0.1, 0.045, 0, 0, 0, DARK, 6, 4).rotateX(0.6).translate(0, 0.6, -0.72),   // and over the forehead
        ...[-1, 1].flatMap((s) => [
            ell(0.016, 0.018, 0.012, s * 0.038, 0.262, -0.957, BLACK, 5, 3),
            ell(0.017, 0.03, 0.022, s * 0.088, 0.52, -0.67, BLACK, 6, 5),
            ell(0.026, 0.075, 0.02, 0, 0, 0, COAT, 6, 4).rotateZ(s * -0.18).translate(s * 0.062, 0.725, -0.56),
        ]),
    ]);
}

/** One leg hanging from its hip at the origin to the hoof at y = -LEG: dark below the knee. */
export const horseLeg = (): BufferGeometry => body([shank([
    [0, -LEG, HOOF], [0.074, -LEG, HOOF], [0.054, -LEG + 0.075, HOOF], [0.054, -LEG + 0.075, DARK], [0.036, -LEG * 0.72, DARK], [0.052, -LEG * 0.52, DARK], [0.056, -LEG * 0.38, COAT], [0.09, 0, COAT],
], 8)]);
