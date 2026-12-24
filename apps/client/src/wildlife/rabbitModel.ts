// A procedural wild rabbit (vildkanin) in its grey-brown coat, as three rigid parts like the deer
// (model.ts): body (with its shoulders, the big haunches and the white scut), head (with the long ears) and
// one short leg used four times. Built standing on y = 0, facing -z; about 0.4 m long.
import { BufferGeometry, Color, MeshStandardMaterial, SphereGeometry } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, melted, taper } from './shapes.ts';

export const RABBIT_RIG = {
    neck: { y: 0.17, z: -0.12 },
    legs: [ // left fore, right fore, left hind, right hind
        [-0.038, 0.095, -0.085], [0.038, 0.095, -0.085], [-0.058, 0.095, 0.08], [0.058, 0.095, 0.08],
    ] as [number, number, number][],
};

const COAT = new Color('#8c7a66');
const BELLY = new Color('#b9ab98');
const DARK = new Color('#4a3e34');
const WHITE = new Color('#f2eee6');
const BLACK = new Color('#141210');
const PINK = new Color('#c99a92');
/** Young ones are a little lighter and greyer. */
export const KIT_TINT = new Color(1.08, 1.06, 1.08);

export function rabbitBody(): BufferGeometry {
    return body([
        ...melted([
            [0.07, 0.072, 0.125, 0, 0.135, 0.0, COAT, 12, 8],      // body, rounded and low
            [0.08, 0.085, 0.085, 0, 0.133, 0.065, COAT, 10, 7],         // its round back end
            [0.055, 0.04, 0.1, 0, 0.09, -0.01, BELLY, 10, 7],           // belly
            [0.036, 0.042, 0.045, 0, 0.165, -0.1, COAT, 7, 5],          // neck
            ...([-1, 1] as const).flatMap((s): Parameters<typeof ell>[] => [
                [0.03, 0.05, 0.042, s * 0.036, 0.115, -0.08, COAT, 7, 5],    // shoulders
                [0.036, 0.066, 0.07, s * 0.055, 0.095, 0.075, COAT, 8, 5],   // haunches
            ]),
        ], 0.015),
        ell(0.032, 0.036, 0.028, 0, 0.165, 0.147, WHITE, 6, 5),    // the white scut
    ]);
}

/** Head with its long ears, the neck at the origin. */
export function rabbitHead(): BufferGeometry {
    const ear = (s: number) => {
        const e = painted(new SphereGeometry(1, 6, 5).scale(0.018, 0.065, 0.01), DARK);
        e.rotateX(0.35).rotateZ(s * 0.15).translate(s * 0.022, 0.1, 0.02);
        const inner = painted(new SphereGeometry(1, 5, 4).scale(0.011, 0.05, 0.006), PINK);
        inner.rotateX(0.35).rotateZ(s * 0.15).translate(s * 0.022, 0.1, 0.012);
        return [e, inner];
    };
    return body([
        ...melted([
            [0.045, 0.045, 0.06, 0, 0.03, -0.03, COAT, 10, 7],          // head
            [0.03, 0.028, 0.03, 0, 0.018, -0.08, BELLY, 6, 5],   // muzzle
        ], 0.012),
        ell(0.008, 0.007, 0.006, 0, 0.026, -0.108, PINK, 5, 4), // nose
        ell(0.01, 0.012, 0.01, 0.036, 0.042, -0.05, BLACK, 5, 4),
        ell(0.01, 0.012, 0.01, -0.036, 0.042, -0.05, BLACK, 5, 4),
        ...ear(1), ...ear(-1),
    ]);
}

/** One leg from its hip at the origin, inside the shoulder or the haunch, to the paw at y = -0.095. */
export function rabbitLeg(): BufferGeometry {
    return body([painted(taper(0.021, 0.0125, 0.075, 6, true), COAT), ell(0.017, 0.014, 0.034, 0, -0.082, -0.014, WHITE, 6, 4)]);
}

export const rabbitMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
rabbitMaterial.defines!.NO_WEATHER = '';
