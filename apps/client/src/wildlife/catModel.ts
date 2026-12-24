// A cat, standing on y = 0 and facing -z, about 0.27 m at the shoulder: slim, striped over its back, light below, its tail up in a bend.
import { CatmullRomCurve3, ConeGeometry, TubeGeometry, Vector3, type BufferGeometry, type Color } from 'three';
import { painted } from '../world/painted.ts';
import { ell, melted, taper, thighs } from './shapes.ts';

/** Where a leg hangs from: this far to either side, up, and before or behind the middle (m). */
export const CAT_LEG = { x: 0.045, y: 0.19, z: 0.12 };
const HIPS = [-1, 1].flatMap((z) => [-1, 1].map((x): [number, number, number] => [x * CAT_LEG.x, CAT_LEG.y, z * CAT_LEG.z]));

/** The tail: up from its root, back over itself at the top, its last quarter dark. */
function tail(fur: Color, dark: Color): BufferGeometry {
    const g = new TubeGeometry(new CatmullRomCurve3([[0.255, 0.165], [0.31, 0.225], [0.4, 0.25], [0.48, 0.235], [0.535, 0.255]].map(([y, z]) => new Vector3(0, y, z))), 9, 0.019, 6), p = painted(g, fur), c = p.attributes.color!;
    for (let i = 0; i < c.count; i++) if (p.attributes.position!.getY(i) > 0.475) c.setXYZ(i, dark.r, dark.g, dark.b);
    return p;
}

/** `fur`, `dark` (stripes, the ears' backs, the tail's tip), `light` (throat, belly, muzzle, paws), `ink` (nose, pupils), `eyes`. */
export function catParts(fur: Color, dark: Color, light: Color, ink: Color, eyes: Color): Record<'body' | 'head' | 'tail', BufferGeometry[]> {
    // over the back, narrower down its sides
    const stripe = (z: number, w: number, y: number) => ell(w, 0.062, 0.015, 0, y, z, dark, 8, 4);
    return {
        body: [
            ...melted([
                [0.068, 0.08, 0.115, 0, 0.245, -0.08, fur, 9, 6],      // chest
                [0.062, 0.068, 0.13, 0, 0.25, 0.04, fur, 9, 6],        // waist
                [0.066, 0.074, 0.085, 0, 0.25, 0.115, fur, 8, 6],       // rump
                [0.048, 0.05, 0.05, 0, 0.235, -0.165, light, 6, 4],     // breast
                [0.044, 0.03, 0.12, 0, 0.196, 0.0, light, 7, 4],        // belly
                ...thighs(HIPS, [0.032, 0.066, 0.046], 0.03, fur, 1.25, 6, 4),
            ], 0.018),
            stripe(-0.075, 0.062, 0.269), stripe(-0.02, 0.06, 0.263), stripe(0.035, 0.059, 0.262), stripe(0.09, 0.061, 0.266),
        ],
        head: [
            ...melted([
                [0.078, 0.07, 0.07, 0, 0.365, -0.205, fur, 10, 7],
                [0.052, 0.062, 0.06, 0, 0.3, -0.155, fur, 8, 5],        // neck: it turns with the head
                [0.03, 0.024, 0.03, 0.017, 0.342, -0.258, light, 6, 4], [0.03, 0.024, 0.03, -0.017, 0.342, -0.258, light, 6, 4],
            ], 0.014),
            ell(0.011, 0.008, 0.009, 0, 0.356, -0.286, ink, 6, 4),
            // (stripes on its brow)
            ...[-0.022, 0, 0.022].map((x) => ell(0.005, 0.01, 0.026, x, 0.425, -0.225, dark, 5, 3)),
            ...[-1, 1].flatMap((s) => [
                painted(new ConeGeometry(0.034, 0.066, 6).scale(1, 1, 0.55).rotateZ(-s * 0.24).translate(s * 0.047, 0.442, -0.19), dark),
                painted(new ConeGeometry(0.021, 0.046, 5).scale(1, 1, 0.45).rotateZ(-s * 0.24).translate(s * 0.047, 0.437, -0.2), light),
                ell(0.015, 0.018, 0.008, s * 0.034, 0.381, -0.264, eyes, 6, 4), ell(0.006, 0.014, 0.005, s * 0.034, 0.381, -0.27, ink, 5, 4),
            ]),
        ],
        tail: [tail(fur, dark), ell(0.019, 0.019, 0.019, 0, 0.535, 0.255, dark, 6, 4)],
    };
}

/** One leg, its top at the origin, the paw light. */
export const catLeg = (fur: Color, light: Color): BufferGeometry[] => [
    painted(taper(0.027, 0.019, 0.165, 5, true), fur), ell(0.024, 0.016, 0.032, 0, -0.174, -0.008, light, 5, 3),
];
