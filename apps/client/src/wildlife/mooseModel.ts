// A procedural moose (älg), drawn a little cartoonish so it reads at once: a dark brown barrel on
// long pale legs, the high hump over the shoulders, a long head with the heavy overhanging muzzle
// and the bell (klocka) under the throat, big ears. Three rigid parts like the deer (body, head
// pivoting at the neck, one leg used four times), plus the bull's palmate antlers as a fourth part
// on the head (Species.headgear). Calves are the same parts scaled down and tinted red-brown.
// Standing on y = 0, facing -z, about 1.8 m at the shoulder.
import { BufferGeometry, Color, MeshStandardMaterial } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, melted, taper } from './shapes.ts';
import type { Rig } from './Animals.tsx';

const LEG = 1.08;
export const MOOSE_RIG: Rig = {
    neck: { y: 1.62, z: -0.78 },
    legs: [[-0.19, LEG, -0.55], [0.19, LEG, -0.55], [-0.18, LEG, 0.6], [0.18, LEG, 0.6]],
};

const COAT = new Color('#4b3424');      // dark brown
const DARK = new Color('#2e2018');      // hump, mane, bell
const LEGS = new Color('#b9a58a');      // the pale grey-beige legs
const MUZZLE = new Color('#5c4231');
const BLACK = new Color('#120d0a');
const BONE = new Color('#d8c49a');      // antlers
/** multiplied onto the coat for calves: lighter, redder */
export const CALF_TINT = new Color(1.55, 1.2, 0.95);

export function mooseBody(): BufferGeometry {
    return body([
        ...melted([
            [0.36, 0.42, 0.88, 0, 1.38, 0.05, COAT, 14, 10],    // barrel
            [0.37, 0.5, 0.42, 0, 1.5, -0.45, COAT, 14, 10],     // deep chest
            [0.27, 0.3, 0.38, 0, 1.78, -0.4, DARK, 12, 8],      // the hump over the shoulders
            [0.31, 0.36, 0.34, 0, 1.4, 0.6, COAT],              // haunch, lower than the shoulders
            [0.26, 0.16, 0.7, 0, 1.08, 0.0, DARK],              // belly
        ], 0.08),
        ell(0.06, 0.08, 0.06, 0, 1.5, 0.93, DARK, 6, 4),       // stub of a tail
    ]);
}

/** Neck and head with the neck base at the origin: a short thick neck, the long head hanging forward. */
export function mooseHead(): BufferGeometry {
    const tilt = 0.75;   // the head points forward and well down
    const L = 0.62;
    const snout = painted(taper(0.15, 0.12, L, 10), COAT);
    snout.rotateX(Math.PI / 2 - tilt).translate(0, 0.18, -0.32);
    const at = (d: number): [number, number] => [0.18 - d * Math.sin(tilt), -0.32 - d * Math.cos(tilt)];
    const [my, mz] = at(L), [ey, ez] = at(0.12);
    const ear = (s: number) => {
        const e = ell(0.06, 0.16, 0.03, 0, 0, 0, COAT, 6, 4);
        e.rotateZ(s * 1.0).rotateX(-0.2).translate(s * 0.17, 0.34, -0.3);
        return e;
    };
    return body([
        ...melted([
            [0.2, 0.26, 0.32, 0, 0.06, -0.12, COAT],                      // neck
            [0.17, 0.17, 0.2, 0, 0.24, -0.34, COAT],                      // skull
        ], 0.06),
        ell(0.07, 0.18, 0.3, 0, 0.24, -0.1, DARK, 8, 6),                  // mane along the neck
        snout,
        ell(0.16, 0.15, 0.17, 0, my - 0.02, mz + 0.02, MUZZLE, 10, 8),    // the heavy overhanging muzzle
        ell(0.03, 0.025, 0.03, 0.07, my - 0.06, mz - 0.11, BLACK, 5, 4),  // nostrils
        ell(0.03, 0.025, 0.03, -0.07, my - 0.06, mz - 0.11, BLACK, 5, 4),
        ell(0.05, 0.17, 0.06, 0, -0.18, -0.38, DARK, 6, 6),               // the bell under the throat
        ell(0.025, 0.025, 0.025, 0.14, ey + 0.08, ez, BLACK, 6, 4),       // eyes
        ell(0.025, 0.025, 0.025, -0.14, ey + 0.08, ez, BLACK, 6, 4),
        ear(1), ear(-1),
    ]);
}

/** One long leg hanging from its hip at the origin to the hoof at y = -LEG. */
export function mooseLeg(): BufferGeometry {
    return body([
        painted(taper(0.12, 0.06, LEG * 0.35, 8), COAT),                          // dark upper leg
        painted(taper(0.055, 0.04, LEG * 0.6, 8).translate(0, -LEG * 0.35, 0), LEGS),
        painted(taper(0.05, 0.055, 0.08, 6).translate(0, -LEG + 0.08, 0), BLACK), // hoof
    ]);
}

/** A bull's antlers in the head's frame: a beam out to each side ending in a broad palm with tines. */
export function mooseAntlers(): BufferGeometry {
    const parts: BufferGeometry[] = [];
    for (const s of [1, -1]) {
        const beam = painted(taper(0.045, 0.035, 0.32, 6), BONE);
        beam.rotateZ(s * 1.25).translate(s * 0.1, 0.36, -0.32);          // out and a little up from the skull
        const palm = ell(0.34, 0.035, 0.2, 0, 0, 0, BONE, 10, 6);
        palm.rotateZ(s * -0.35).translate(s * 0.55, 0.56, -0.28);       // the flat shovel, tilted up
        parts.push(beam, palm);
        for (let i = 0; i < 5; i++) {
            const tine = painted(taper(0.028, 0.008, 0.16, 5), BONE);
            const u = i / 4;
            tine.rotateX(Math.PI).rotateZ(s * (0.2 - u * 0.5)).translate(s * (0.32 + u * 0.48), 0.6 + u * 0.12, -0.44 + u * 0.3);
            parts.push(tine);
        }
    }
    return body(parts);
}

export const mooseMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
mooseMaterial.defines!.NO_WEATHER = '';
