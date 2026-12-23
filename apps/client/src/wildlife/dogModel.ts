// A dog, standing on y = 0 and facing -z: the townsfolk's on its lead (wildlife/dogs.ts) and the one
// that follows a player (pets/), its parts moving.
import { Color, CylinderGeometry, type BufferGeometry } from 'three';
import { painted } from '../world/painted.ts';
import { ell, melted, thighs } from './shapes.ts';

const INK = new Color('#14141c'), COLLAR = new Color(2.6, 0.16, 0.12);   // (red on a dark dog too, whose own colour is laid over it)
/** Where a leg hangs from: this far to either side, up, and before or behind the middle (m). */
export const DOG_LEG = { x: 0.07, y: 0.23, z: 0.15 };
const HIPS = [-1, 1].flatMap((z) => [-1, 1].map((x): [number, number, number] => [x * DOG_LEG.x, DOG_LEG.y, z * DOG_LEG.z]));

/** `fur`, `dark` (the ears), `light` (muzzle, breast, the tail's tip). Few triangles: the town is full of them, and all are drawn in full. */
export function dogParts(fur: Color, dark: Color, light: Color): Record<'body' | 'head' | 'tail', BufferGeometry[]> {
    return {
        body: [
            ...melted([
                [0.122, 0.135, 0.17, 0, 0.34, -0.1, fur, 8, 6],       // chest
                [0.108, 0.115, 0.2, 0, 0.348, 0.1, fur, 8, 6],        // waist and rump
                ...thighs(HIPS, [0.052, 0.1, 0.075], 0.04, fur, 1.2, 6, 4),
            ], 0.03),
        ],
        head: [
            ...melted([
                [0.12, 0.115, 0.12, 0, 0.51, -0.27, fur, 8, 6],
                [0.084, 0.1, 0.09, 0, 0.44, -0.19, fur, 6, 4],    // neck: it turns with the head, or it stays up when the nose goes down
                [0.062, 0.05, 0.085, 0, 0.475, -0.385, light, 6, 4],  // muzzle
            ], 0.02),
            painted(new CylinderGeometry(0.093, 0.1, 0.032, 8, 1, true).rotateX(0.5).translate(0, 0.437, -0.205), COLLAR),
            ell(0.028, 0.022, 0.018, 0, 0.497, -0.462, INK, 5, 3),
            ...[-1, 1].flatMap((s) => [
                ell(0.016, 0.023, 0.012, s * 0.05, 0.54, -0.375, INK, 5, 3),
                ell(0.028, 0.08, 0.05, 0, 0, 0, dark, 5, 4).translate(0, -0.055, 0).rotateZ(s * 0.35).rotateX(0.12).translate(s * 0.095, 0.592, -0.245),   // hanging
            ]),
        ],
        tail: [
            painted(new CylinderGeometry(0.024, 0.034, 0.17, 5, 1, true).translate(0, 0.085, 0).rotateX(0.6).translate(0, 0.4, 0.25), fur),
            ell(0.026, 0.04, 0.026, 0, 0, 0, light, 5, 3).rotateX(0.6).translate(0, 0.55, 0.352),
        ],
    };
}

/** One leg, its top at the origin, the paw light. */
export const dogLeg = (fur: Color, light: Color): BufferGeometry[] => [
    painted(new CylinderGeometry(0.042, 0.029, 0.2, 5, 1, true).translate(0, -0.1, 0), fur), ell(0.037, 0.026, 0.05, 0, -0.205, -0.012, light, 5, 3),
];
