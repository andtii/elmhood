// A procedural wild boar (vildsvin) in its dark winter coat: high withers with a bristly crest,
// a broad head with a short blunt snout ending in its flat disc, slim hindquarters and short legs. Three rigid
// parts like the deer (body, head pivoting at the neck, one leg used four times), so all boar
// are drawn by three InstancedMeshes; piglets are the same parts scaled down and tinted red-brown
// (in winter this year's young have lost their stripes). Standing on y = 0, facing -z, ~0.75 m at
// the shoulder.
import { BufferGeometry, Color, MeshStandardMaterial } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, growing, melted, taper, thighs } from './shapes.ts';
import type { Rig } from './Animals.tsx';

const LEG = 0.42;
export const BOAR_RIG: Rig = {
    neck: { y: 0.6, z: -0.4 },
    legs: [[-0.11, LEG, -0.28], [0.11, LEG, -0.28], [-0.1, LEG, 0.33], [0.1, LEG, 0.33]],
};

const COAT = new Color('#66574a');
const BELLY = new Color('#4f443a');
const CREST = new Color('#38302a');
const SNOUT = new Color('#5d4d42');
const DISC = new Color('#8a6c64');
const BLACK = new Color('#120f0d');
/** multiplied onto the coat for piglets: red-brown */
export const PIGLET_TINT = new Color(1.55, 1.12, 0.92);

export function boarBody(): BufferGeometry {
    const tail = painted(taper(0.022, 0.012, 0.24, 5), COAT);
    tail.rotateX(-0.2).translate(0, 0.64, 0.5);
    return body([
        ...melted([
            [0.21, 0.24, 0.5, 0, 0.55, 0.04, COAT, 14, 10],     // barrel
            [0.23, 0.29, 0.28, 0, 0.6, -0.2, COAT, 14, 10],     // high shoulders
            [0.18, 0.21, 0.22, 0, 0.53, 0.32, COAT],            // slim haunch
            [0.16, 0.1, 0.42, 0, 0.4, -0.02, BELLY],            // belly
            ...thighs(BOAR_RIG.legs, [0.088, 0.16, 0.12], 0.05, COAT),
        ], 0.05),
        // the bristly mane, from the neck over the shoulders and on down the back in one ridge
        ...melted([
            [0.046, 0.075, 0.17, 0, 0.815, -0.33, CREST, 7, 5], [0.052, 0.085, 0.2, 0, 0.85, -0.18, CREST, 7, 5],
            [0.048, 0.08, 0.22, 0, 0.8, 0.02, CREST, 7, 5], [0.038, 0.06, 0.22, 0, 0.745, 0.21, CREST, 7, 5],
        ], 0.05),
        tail,
        ell(0.03, 0.05, 0.03, 0, 0.39, 0.55, CREST, 6, 4),     // tail tuft
    ]);
}

/** Head with the neck (at the origin) behind it, made straight ahead and then bent down a little: a broad skull, a short blunt snout and its disc. */
export function boarHead(): BufferGeometry {
    const skull: Parameters<typeof melted>[0] = [
        [0.19, 0.21, 0.2, 0, -0.01, 0.06, COAT],              // thick neck into the shoulders
        [0.135, 0.145, 0.175, 0, 0.015, -0.13, COAT],         // skull and cheeks
    ];
    const snout = painted(taper(0.1, 0.072, 0.14, 10), SNOUT).rotateX(Math.PI / 2).translate(0, -0.025, -0.2);
    const nose = -0.405;
    const ear = (s: number) => {
        const e = ell(0.042, 0.08, 0.02, 0, 0, 0, CREST, 6, 4);
        e.rotateZ(s * -0.4).rotateX(0.15).translate(s * 0.095, 0.165, -0.075);
        return e;
    };
    return body([
        ...melted(skull, 0.05),
        growing(snout, skull, 0.06),
        ell(0.084, 0.076, 0.026, 0, -0.022, nose, DISC, 12, 6),                                    // the flat disc
        ell(0.014, 0.02, 0.012, 0.03, -0.018, nose - 0.021, BLACK, 5, 4),                          // nostrils
        ell(0.014, 0.02, 0.012, -0.03, -0.018, nose - 0.021, BLACK, 5, 4),
        ell(0.018, 0.028, 0.02, 0.107, 0.066, -0.2, BLACK, 6, 5),                                  // eyes
        ell(0.018, 0.028, 0.02, -0.107, 0.066, -0.2, BLACK, 6, 5),
        ear(1), ear(-1),
    ]).rotateX(-0.3);
}

/** One leg hanging from its hip at the origin to the trotter at y = -LEG. */
export function boarLeg(): BufferGeometry {
    return body([
        painted(taper(0.075, 0.04, LEG * 0.5, 8, true), COAT),
        painted(taper(0.039, 0.028, LEG * 0.5, 8, true).translate(0, -LEG * 0.5, 0), COAT),
        painted(taper(0.03, 0.03, 0.05, 6).translate(0, -LEG + 0.05, 0), BLACK), // trotter
    ]);
}

export const boarMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
boarMaterial.defines!.NO_WEATHER = '';
