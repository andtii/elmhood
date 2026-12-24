// A procedural roe deer (rådjur) in its grey-brown winter coat, as three rigid parts so every deer
// in town is drawn by three InstancedMeshes: body (with the white rump patch and tail), head +
// neck (pivots at the neck base) and one leg (pivots at the hip/shoulder, used four times).
// Built standing on y = 0, facing -z (yaw 0, like the avatars), ~0.75 m at the shoulder.
import { BufferGeometry, Color, MeshStandardMaterial } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, growing, melted, taper, thighs } from './shapes.ts';

/** Where the parts attach, in the deer's own frame (metres). */
export const RIG = {
    neck: { y: 0.8, z: -0.36 },
    legs: [ // [x, y, z]: left fore, right fore, left hind, right hind
        [-0.085, 0.6, -0.3], [0.085, 0.6, -0.3], [-0.09, 0.62, 0.3], [0.09, 0.62, 0.3],
    ] as [number, number, number][],
    legLength: 0.6,
};

const COAT = new Color('#8a6b52');       // winter coat: grey-brown, a little warm so it reads in the forest
const BELLY = new Color('#a6907a');
const DARK = new Color('#3b3129');
const WHITE = new Color('#ece6dc');
const BLACK = new Color('#141210');

export function deerBody(): BufferGeometry {
    return body([
        ...melted([
            [0.15, 0.19, 0.46, 0, 0.74, 0.0, COAT, 14, 10],      // barrel
            [0.155, 0.2, 0.2, 0, 0.77, -0.27, COAT],             // chest / withers
            [0.15, 0.19, 0.2, 0, 0.76, 0.26, COAT],              // haunch
            [0.12, 0.08, 0.34, 0, 0.6, 0.0, BELLY],              // belly
            [0.13, 0.15, 0.09, 0, 0.75, 0.43, WHITE],           // rump patch ("spegel")
            [0.03, 0.03, 0.03, 0, 0.82, 0.48, WHITE, 6, 4],      // tail tuft
            ...thighs(RIG.legs, [0.062, 0.15, 0.09], 0.06, COAT),
        ], 0.028),
    ]);
}

/** Neck and head, with the neck base at the origin; the neck rises forward. */
export function deerHead(): BufferGeometry {
    const neck = painted(taper(0.092, 0.05, 0.36, 8, true), COAT);
    neck.rotateX(-0.55 - Math.PI); // hanging -y -> pointing up and forward (-z)
    // neck tip: rotate (0, -0.36, 0) by -0.55 - pi about x
    const a = -0.55 - Math.PI, tipY = -0.36 * Math.cos(a), tipZ = -0.36 * Math.sin(a);
    const hy = tipY + 0.03, hz = tipZ - 0.06;
    const skull: Parameters<typeof ell> = [0.062, 0.07, 0.12, 0, hy, hz - 0.03, COAT];
    // what the neck comes out of: a ball inside the chest, never drawn, where its throat has the breast's light with the head up and its nape the shoulders' with the head down, grazing
    const root: Parameters<typeof ell> = [0.11, 0.11, 0.11, 0, -0.048, 0.03, COAT];
    const ear = (s: number) => {
        const e = ell(0.025, 0.07, 0.014, 0, 0, 0, DARK, 6, 4);
        e.rotateZ(s * 0.5).rotateX(0.2).translate(s * 0.05, hy + 0.09, hz + 0.04);
        return e;
    };
    return body([
        growing(neck, [root, skull], 0.04),
        ...melted([
            skull,
            [0.04, 0.045, 0.08, 0, hy - 0.025, hz - 0.13, DARK],  // muzzle
        ], 0.018),
        ell(0.022, 0.02, 0.02, 0, hy - 0.022, hz - 0.205, BLACK, 6, 4), // nose
        ell(0.026, 0.018, 0.045, 0, hy - 0.056, hz - 0.125, WHITE, 8, 5),    // white chin
        ell(0.014, 0.018, 0.016, 0.055, hy + 0.02, hz - 0.06, BLACK, 6, 4),
        ell(0.014, 0.018, 0.016, -0.055, hy + 0.02, hz - 0.06, BLACK, 6, 4),
        ear(1), ear(-1),
    ]);
}

/** One leg hanging from its hip at the origin to the hoof at y = -RIG.legLength. */
export function deerLeg(): BufferGeometry {
    const L = RIG.legLength;
    return body([
        painted(taper(0.055, 0.03, L * 0.45, 7, true), COAT),
        painted(taper(0.028, 0.02, L * 0.55, 7, true).translate(0, -L * 0.45, 0), COAT),
        painted(taper(0.024, 0.022, 0.05, 6).translate(0, -L + 0.05, 0), BLACK), // hoof
    ]);
}

export const deerMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
deerMaterial.defines!.NO_WEATHER = '';
