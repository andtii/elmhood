// A red squirrel in three parts, moved by Squirrels.tsx: the body with its paws, the head, hinged at the origin where it sits on the neck, and the tail, hinged at
// the origin too, up its back in a bend. On all fours on y = 0, facing -z, about 0.24 m without the tail. Rust red with a white front, tufts on its ears.
import { BufferGeometry, Color, MeshStandardMaterial } from 'three';
import { body, ell, melted } from './shapes.ts';

const FUR = new Color('#a34e26'), DARK = new Color('#74351b'), WHITE = new Color('#efe6d8'), INK = new Color('#0f0b0a');
/** Laid over it from November to March: greyer. */
export const WINTER = new Color(0.72, 0.92, 1.35);
/** A little larger than life, so that one sees it over a lawn. */
export const SIZE = 1.45;
/** Where the tail begins, and about where it sits up. */
export const RUMP = { y: 0.05, z: 0.085 };
/** Where the head turns. */
export const NAPE = { y: 0.074, z: -0.07 };

/** `paws`: with them under it (`squirrelLeg` else, for one that follows a player: pets/). */
export function squirrelBody(paws = true): BufferGeometry {
    return body([
        ...melted([
            [0.038, 0.042, 0.085, 0, 0.066, 0.01, FUR, 9, 7],
            [0.036, 0.046, 0.05, 0, 0.06, 0.055, FUR, 8, 6],
            [0.028, 0.03, 0.06, 0, 0.05, -0.045, WHITE, 7, 5],
            [0.023, 0.022, 0.028, 0, 0.064, -0.054, FUR, 7, 5],        // neck
        ], 0.012),
        ...[-1, 1].flatMap((s) => [
            ell(0.02, 0.035, 0.034, s * 0.03, 0.04, 0.05, FUR, 6, 5),              // haunches
            ...(paws ? [
                ell(0.01, 0.008, 0.026, s * 0.03, 0.008, 0.03, DARK, 5, 3),            // paws
                ell(0.009, 0.028, 0.011, s * 0.019, 0.028, -0.058, FUR, 5, 4), ell(0.008, 0.007, 0.014, s * 0.019, 0.007, -0.066, DARK, 5, 3),
            ] : []),
        ]),
    ]);
}

/** One leg, hung at the origin, 0.05 m long. */
export const squirrelLeg = (): BufferGeometry => body([ell(0.01, 0.028, 0.012, 0, -0.022, 0, FUR, 6, 4), ell(0.01, 0.008, 0.017, 0, -0.042, -0.007, DARK, 6, 4)]);

export const squirrelHead = (): BufferGeometry => body([
    ...melted([
        [0.021, 0.02, 0.022, 0, 0, 0, FUR, 7, 5],
        [0.031, 0.031, 0.036, 0, 0.027, -0.026, FUR, 8, 6],
        [0.018, 0.016, 0.024, 0, 0.015, -0.054, WHITE, 6, 5],   // muzzle
    ], 0.012),
    ell(0.006, 0.005, 0.005, 0, 0.02, -0.077, INK, 5, 3),
    ...[-1, 1].flatMap((s) => [
        ell(0.006, 0.0095, 0.008, s * 0.0275, 0.033, -0.039, INK, 5, 3),
        ell(0.009, 0.024, 0.006, 0, 0.018, 0, DARK, 5, 4).rotateZ(s * -0.2).translate(s * 0.019, 0.049, -0.016),
    ]),
]);

/** The tail from its root at the origin: back, up and over, thickest above. */
export const squirrelTail = (): BufferGeometry => body(melted([
    [0.018, 0.018, 0.04, 0, 0.012, 0.024, FUR, 6, 4], [0.028, 0.055, 0.03, 0, 0.062, 0.05, FUR, 8, 6], [0.034, 0.055, 0.034, 0, 0.128, 0.045, FUR, 8, 6], [0.026, 0.03, 0.034, 0, 0.178, 0.062, DARK, 7, 5],
], 0.02));

export const squirrelMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
squirrelMaterial.defines!.NO_WEATHER = '';
