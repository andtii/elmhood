// A small procedural bird in rigid parts, each one InstancedMesh for all birds: the body with its tail, the
// head, the legs (seen on the ground alone) and half a wing, used four times: the arm hinged at the shoulder
// and the hand at the arm's end, the left ones mirrored. Built in pale greys and tinted per kind by the
// instance colour. Facing -z, about 0.3 m long (a jackdaw; sparrows are the same model, scaled down).
import { BufferGeometry, Color, ConeGeometry, DoubleSide, MeshStandardMaterial, SphereGeometry } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell } from './shapes.ts';
import type { BirdKind } from './birds.ts';

/** Shoulder of the right wing in the bird's frame; the left one is mirrored in x. */
export const WING_ROOT: [number, number, number] = [0.035, 0.02, -0.02];
/** How long the wing's arm is, from the shoulder to where the hand begins. */
export const ARM = 0.1;
/** Where the head sits on the neck. */
export const NECK: [number, number, number] = [0, 0.03, -0.062];
/** How high the body's middle is over the feet. */
export const LEGS = 0.082;

const BASE = new Color('#d8d8d8');
const NAPE = new Color('#f0f0f0');   // a jackdaw's grey nape, a sparrow's pale cheek
const BEAK = new Color('#2a2622');
const EYE = new Color('#e8e4d8');

/** Instance colour per kind: body and wings. */
export const TINT: Record<BirdKind, Color> = {
    jackdaw: new Color('#34363b'),
    sparrow: new Color('#8a6a4a'),
};
/** The head's: a jackdaw's is grey. */
export const HEAD: Record<BirdKind, Color> = { jackdaw: new Color('#5b5f68'), sparrow: new Color('#94765a') };
/** Drawn size per kind (a little larger than life, so they read from the ground). */
export const SIZE: Record<BirdKind, number> = { jackdaw: 1.6, sparrow: 1.0 };

/** Calls `f` on every corner of a shape, to bend it. */
function bend(g: BufferGeometry, f: (x: number, y: number, z: number) => [number, number, number]) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
}

export function birdBody(): BufferGeometry {
    // a drop: full at the breast, drawn out to the rump, and a flat tail that widens
    const trunk = bend(new SphereGeometry(1, 9, 7).scale(0.045, 0.045, 0.095), (x, y, z) => { const k = z > 0 ? 1 - 3.2 * z : 1; return [x * k, y * k + z * 0.05, z]; });
    const tail = bend(new SphereGeometry(1, 6, 4).scale(0.03, 0.007, 0.07), (x, y, z) => [x * (0.75 + 5 * (z + 0.07)), y - z * 0.12, z + 0.125]);
    return body([painted(trunk, BASE), painted(tail, BASE)]);
}

/** The head, turning about the neck at the origin. */
export function birdHead(): BufferGeometry {
    const beak = painted(new ConeGeometry(0.012, 0.045, 5).rotateX(-Math.PI / 2).translate(0, 0.02, -0.072), BEAK);
    return body([
        ell(0.035, 0.035, 0.04, 0, 0.018, -0.022, NAPE, 8, 6), beak,
        ell(0.008, 0.008, 0.008, 0.029, 0.026, -0.038, EYE, 5, 4),
        ell(0.008, 0.008, 0.008, -0.029, 0.026, -0.038, EYE, 5, 4),
    ]);
}

/** Both legs, standing on the origin, toes ahead. */
export function birdLegs(): BufferGeometry {
    return body([0.017, -0.017].flatMap((x) => [
        ell(0.0045, LEGS / 2, 0.0045, x, LEGS / 2, 0.004, BEAK, 4, 3),
        ell(0.008, 0.004, 0.02, x, 0.004, -0.012, BEAK, 4, 3),
    ]));
}

/** Half a wing reaching out along +x from its hinge at the origin: broad there, narrower and swept back at its end. */
export function birdWing(): BufferGeometry {
    const g = new SphereGeometry(1, 8, 4).scale(0.06, 0.007, 0.05).translate(0.054, 0, 0.012);
    return body([painted(bend(g, (x, y, z) => { const u = Math.max(0, x / 0.114); return [x, y, z * (1.12 - 0.42 * u) + 0.022 * u * u]; }), BASE)]);
}

export const birdMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: DoubleSide });
birdMaterial.defines!.NO_WEATHER = '';
