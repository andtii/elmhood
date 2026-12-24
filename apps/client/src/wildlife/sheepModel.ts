// A procedural sheep, three rigid parts like the deer (model.ts): a ball of wool on thin dark legs, a dark face out of it with its ears straight out. White as it
// is; sheep.ts makes grey and brown ones of it. Standing on y = 0, facing -z, about 0.75 m at the shoulder.
import { BufferGeometry, Color, Vector3 } from 'three';
import { body, ell, melted, shank } from './shapes.ts';
import type { Rig } from './Animals.tsx';

const LEG = 0.36;
export const SHEEP_RIG: Rig = {
    neck: { y: 0.62, z: -0.36 },
    legs: [[-0.12, LEG, -0.25], [0.12, LEG, -0.25], [-0.12, LEG, 0.26], [0.12, LEG, 0.26]],
};
const WOOL = new Color('#ebe4d5'), DARK = new Color('#3a322d'), BLACK = new Color('#0f0c0b');

/** Wool: its corners a little out or in, as in tufts, darker where they are in. */
function woolly(g: BufferGeometry): BufferGeometry {
    const p = g.attributes.position!, n = g.attributes.normal!, c = g.attributes.color!, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i));
        const t = Math.sin(v.x * 31 + v.y * 23) * Math.sin(v.z * 29 - v.y * 17 + 1), o = 0.014 * t, k = 1 + 0.13 * t;
        p.setXYZ(i, v.x + n.getX(i) * o, v.y + n.getY(i) * o, v.z + n.getZ(i) * o);
        c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    return g;
}

export function sheepBody(): BufferGeometry {
    return body([
        ...melted([
            [0.245, 0.25, 0.42, 0, 0.57, 0.02, WOOL, 14, 10],
            [0.21, 0.24, 0.24, 0, 0.59, -0.24, WOOL, 10, 7],
            [0.23, 0.24, 0.22, 0, 0.58, 0.26, WOOL, 10, 7],
        ], 0.06).map(woolly),
        ell(0.045, 0.1, 0.04, 0, 0.55, 0.47, WOOL, 6, 4),
    ]);
}

/** Neck and head, the neck's base at the origin. */
export function sheepHead(): BufferGeometry {
    return body([
        ...melted([[0.13, 0.16, 0.17, 0, 0.05, -0.05, WOOL, 9, 7], [0.1, 0.085, 0.1, 0, 0.19, -0.15, WOOL, 8, 5]], 0.04).map(woolly),   // the woolly neck, and its top
        ...melted([[0.076, 0.085, 0.11, 0, 0.145, -0.21, DARK, 9, 7], [0.056, 0.058, 0.09, 0, 0.09, -0.31, DARK, 8, 6]], 0.02),
        ...[-1, 1].flatMap((s) => [
            ell(0.011, 0.02, 0.014, s * 0.066, 0.165, -0.265, WOOL, 6, 4), ell(0.007, 0.012, 0.008, s * 0.075, 0.165, -0.272, BLACK, 5, 3),
            ell(0.075, 0.03, 0.014, 0, 0, 0, DARK, 6, 4).rotateZ(s * -0.25).translate(s * 0.13, 0.17, -0.17),
        ]),
    ]);
}

export const sheepLeg = (): BufferGeometry => body([shank([[0, -LEG, BLACK], [0.034, -LEG, BLACK], [0.028, -LEG + 0.04, BLACK], [0.028, -LEG + 0.04, DARK], [0.024, -LEG * 0.6, DARK], [0.05, 0, DARK]], 7)]);
