// A cat, standing on y = 0 and facing -z, about 0.27 m at the shoulder: striped, its tail straight up.
import { ConeGeometry, type BufferGeometry, type Color } from 'three';
import { painted } from '../world/painted.ts';
import { ell, melted, taper, thighs } from './shapes.ts';

/** Where a leg hangs from: this far to either side, up, and before or behind the middle (m). */
export const CAT_LEG = { x: 0.05, y: 0.19, z: 0.12 };
const HIPS = [-1, 1].flatMap((z) => [-1, 1].map((x): [number, number, number] => [x * CAT_LEG.x, CAT_LEG.y, z * CAT_LEG.z]));

/** `fur`, `dark` (stripes, ears), `light` (chest, muzzle), `ink` (nose, pupils), `eyes`. */
export function catParts(fur: Color, dark: Color, light: Color, ink: Color, eyes: Color): Record<'body' | 'head' | 'tail', BufferGeometry[]> {
    const stripe = (z: number, r: number) => ell(r, r * 0.98, 0.014, 0, 0.243, z, dark, 8, 4);
    return {
        body: [
            ...melted([
                [0.082, 0.085, 0.2, 0, 0.24, 0, fur, 10, 7], [0.06, 0.07, 0.06, 0, 0.225, -0.155, light, 8, 5],
                ...thighs(HIPS, [0.036, 0.07, 0.05], 0.03, fur, 1.25, 6, 4),
            ], 0.02),
            stripe(-0.04, 0.084), stripe(0.03, 0.085), stripe(0.095, 0.077),
        ],
        head: [
            ell(0.085, 0.078, 0.078, 0, 0.36, -0.2, fur, 10, 7),
            ell(0.045, 0.03, 0.035, 0, 0.337, -0.262, light, 8, 6), ell(0.011, 0.009, 0.01, 0, 0.35, -0.297, ink, 6, 4),
            ...[-1, 1].flatMap((s) => [
                painted(new ConeGeometry(0.034, 0.07, 4).rotateZ(-s * 0.22).translate(s * 0.052, 0.437, -0.19), dark),
                ell(0.015, 0.019, 0.007, s * 0.035, 0.375, -0.264, eyes, 6, 4), ell(0.008, 0.015, 0.005, s * 0.035, 0.375, -0.269, ink, 6, 4),
            ]),
        ],
        tail: [
            painted(taper(0.02, 0.018, 0.2, 6).rotateX(Math.PI + 0.25).translate(0, 0.28, 0.17), fur),
            painted(taper(0.019, 0.016, 0.07, 6).rotateX(Math.PI - 0.35).translate(0, 0.47, 0.22), dark),
        ],
    };
}

/** One leg, its top at the origin, the paw light. */
export const catLeg = (fur: Color, light: Color): BufferGeometry[] => [
    painted(taper(0.027, 0.019, 0.165, 5, true), fur), ell(0.024, 0.016, 0.032, 0, -0.174, -0.008, light, 5, 3),
];
