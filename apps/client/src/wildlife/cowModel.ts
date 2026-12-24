// A procedural cow, three rigid parts like the deer (model.ts): a long deep barrel with hips one sees, white from the belly up in patches, a pink udder, a hanging
// tail with its tuft; neck and head with ears straight out, a white blaze and a pink muzzle, no horns; one leg used four times, white below. Red and white as the
// commonest Swedish breed; cows.ts makes some darker, some paler. Standing on y = 0, facing -z, about 1.35 m at the shoulder.
import { BufferGeometry, Color, MeshStandardMaterial } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, growing, melted, shank, taper, thighs } from './shapes.ts';
import type { Rig } from './Animals.tsx';

const LEG = 0.72;
export const COW_RIG: Rig = {
    neck: { y: 1.14, z: -0.78 },
    legs: [[-0.2, LEG, -0.56], [0.2, LEG, -0.56], [-0.2, LEG, 0.62], [0.2, LEG, 0.62]],
};
const COAT = new Color('#7c4a33'), WHITE = new Color('#efe9de'), PINK = new Color('#d9a297'), BLACK = new Color('#15110f'), HOOF = new Color('#3a322c');

/** White from below and in patches, by where a corner is: soft at the edges, as the corners are far apart. */
function patched(g: BufferGeometry): BufferGeometry {
    const p = g.attributes.position!, c = g.attributes.color!, q = new Color();
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = Math.sin(z * 5.1 + x * 3.2 + 0.7) + Math.sin(y * 6.3 - z * 2.4 + 1.9 + x * 4) + (0.92 - y) * 4.2, k = Math.min(1, Math.max(0, (w - 0.55) / 0.3));
        q.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(WHITE, k);
        c.setXYZ(i, q.r, q.g, q.b);
    }
    return g;
}

export function cowBody(): BufferGeometry {
    return body([
        ...melted([
            [0.36, 0.39, 0.92, 0, 1.03, 0.04, COAT, 14, 10],      // barrel
            [0.31, 0.37, 0.38, 0, 1.05, -0.52, COAT],            // shoulders
            [0.35, 0.33, 0.36, 0, 1.09, 0.58, COAT],              // hips, broad and high
            [0.31, 0.24, 0.62, 0, 0.82, 0.08, COAT, 10, 7],                // a deep belly
            ...thighs(COW_RIG.legs, [0.15, 0.28, 0.19], 0.12, COAT, 1.15, 7, 5),
        ], 0.09).map(patched),
        ell(0.15, 0.13, 0.17, 0, 0.63, 0.42, PINK, 8, 6),       // udder
        painted(taper(0.03, 0.018, 0.74, 5).rotateX(-0.09).translate(0, 1.32, 0.9), COAT),
        ell(0.045, 0.12, 0.045, 0, 0.52, 0.98, WHITE, 6, 4),    // the tail's tuft
    ]);
}

/** A blaze down the front of the head, by where a corner is. */
function blazed(g: BufferGeometry): BufferGeometry {
    const p = g.attributes.position!, n = g.attributes.normal!, c = g.attributes.color!;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < -0.56 && c.getX(i) < 0.4 && n.getY(i) > 0.2 && Math.abs(p.getX(i)) < 0.05) c.setXYZ(i, WHITE.r, WHITE.g, WHITE.b);
    return g;
}

/** Neck and head, the neck's base at the origin: held level, a little up. */
export function cowHead(): BufferGeometry {
    return body([
        ...melted([
            [0.17, 0.26, 0.36, 0, -0.01, -0.1, COAT, 10, 7],               // neck, deep below
            [0.135, 0.18, 0.28, 0, 0.09, -0.3, COAT, 10, 7],               // from the one to the other
            [0.14, 0.15, 0.17, 0, 0.17, -0.47, COAT, 10, 7],                // skull
            [0.108, 0.13, 0.2, 0, 0.065, -0.6, COAT, 10, 8],            // face
            [0.1, 0.09, 0.09, 0, -0.03, -0.755, PINK, 10, 7],          // muzzle
        ], 0.03).map((g, i) => (i ? blazed(g) : growing(g, [[0.31, 0.37, 0.38, 0, -0.09, 0.26, COAT]], 0.07))),   // (the neck out of the shoulders, as cowBody has them)
        ...[-1, 1].flatMap((s) => [
            ell(0.02, 0.016, 0.012, s * 0.045, -0.015, -0.838, BLACK, 5, 3),
            ell(0.02, 0.034, 0.024, s * 0.124, 0.17, -0.555, BLACK, 6, 5),
            ell(0.11, 0.05, 0.022, 0, 0, 0, COAT, 7, 5).rotateZ(s * -0.18).translate(s * 0.22, 0.22, -0.4),
        ]),
    ]);
}

/** One leg hanging from its hip at the origin to the hoof at y = -LEG: dark above, white from the knee. */
export const cowLeg = (): BufferGeometry => body([shank([
    [0, -LEG, HOOF], [0.07, -LEG, HOOF], [0.061, -LEG + 0.075, HOOF], [0.061, -LEG + 0.075, WHITE], [0.047, -LEG * 0.7, WHITE], [0.063, -LEG * 0.52, WHITE], [0.068, -LEG * 0.4, COAT], [0.105, 0, COAT],
], 8)]);

/** The grazers' one material. */
export const grazerMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
grazerMaterial.defines!.NO_WEATHER = '';
