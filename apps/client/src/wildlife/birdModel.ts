// A small procedural bird in rigid parts, each one InstancedMesh for all birds: the body with its tail, the
// head, the legs (seen on the ground alone), half a wing, used four times in flight: the arm hinged at the shoulder
// and the hand at the arm's end, the left ones mirrored, and both wings as they lie closed. Built in pale greys and tinted per kind by the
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
const BEAK = new Color('#2a2622');
const EYE = new Color('#0d0c0c');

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

/** Each corner of `g` darker or lighter, by where it is (times its bird's own colour). */
function shaded(g: BufferGeometry, f: (x: number, y: number, z: number) => number) {
    const p = g.getAttribute('position'), c = g.getAttribute('color');
    for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
    return g;
}
const between = (a: number, b: number, v: number) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };

export function birdBody(): BufferGeometry {
    // a drop: full at the breast, drawn out to the rump, and a flat tail that widens
    const trunk = bend(new SphereGeometry(1, 9, 7).scale(0.045, 0.045, 0.095), (x, y, z) => { const k = z > 0 ? 1 - 3.2 * z : 1; return [x * k, y * k + z * 0.05, z]; });
    const tail = bend(new SphereGeometry(1, 6, 4).scale(0.03, 0.007, 0.07), (x, y, z) => [x * (0.75 + 5 * (z + 0.07)), y - z * 0.12, z + 0.125]);
    // (a paler breast and belly under a darker back, and the tail darker still)
    return body([shaded(painted(trunk, BASE), (_, y) => 1.9 - 1.05 * between(-0.03, 0.015, y)), shaded(painted(tail, BASE), () => 0.75)]);
}

/** The head, turning about the neck at the origin. */
export function birdHead(): BufferGeometry {
    const beak = painted(new ConeGeometry(0.0135, 0.036, 5).scale(0.8, 1, 1).rotateX(-Math.PI / 2 - 0.12).translate(0, 0.013, -0.071), BEAK);
    // a round skull, drawn out behind into the neck
    const skull = painted(bend(new SphereGeometry(1, 10, 8).scale(0.035, 0.035, 0.04).translate(0, 0.018, -0.022), (x, y, z) => { const u = between(0, 0.05, z - y + 0.02); return [x, y - 0.014 * u, z + 0.016 * u]; }), BASE);
    // a dark cap down over the forehead, pale cheeks and nape (a jackdaw's silver neck, a sparrow's cheeks)
    const head = shaded(skull, (_, y, z) => 1.8 - 1.3 * between(0.02, 0.036, y - 0.35 * (z + 0.022)));
    return body([
        head, beak,
        ell(0.0055, 0.0095, 0.008, 0.0295, 0.021, -0.036, EYE, 5, 4),
        ell(0.0055, 0.0095, 0.008, -0.0295, 0.021, -0.036, EYE, 5, 4),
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
    const half = painted(bend(g, (x, y, z) => { const u = Math.max(0, x / 0.114); return [x, y, z * (1.12 - 0.42 * u) + 0.022 * u * u]; }), BASE);
    return body([shaded(half, (_, __, z) => 1.05 - 0.4 * between(0.01, 0.05, z))]);   // (its hind edge darker)
}

/** Both wings closed, in the body's frame: each one drop along its side from the shoulder, drawn out to a point over the root of the tail, where the long feathers lie dark. */
export function birdFolded(): BufferGeometry {
    return body([1, -1].map((s) => {
        const g = bend(new SphereGeometry(1, 8, 5).scale(0.0155, 0.031, 0.088).translate(0.0345, 0.006, 0.026), (x, y, z) => {
            const u = between(0, 0.115, z);
            return [s * (0.0345 - 0.022 * u + (x - 0.0345) * (1 - 0.35 * u)), 0.006 + 0.013 * u + (y - 0.006) * (1 - 0.72 * u) - 0.25 * Math.max(0, z - 0.06), z];
        });
        // (mirrored, its faces look in: turned about)
        if (s < 0) { const i = g.index!.array; for (let k = 0; k < i.length; k += 3) { const a = i[k]!; i[k] = i[k + 1]!; i[k + 1] = a; } g.computeVertexNormals(); }
        // (its flight feathers darker)
        return shaded(painted(g, BASE), (_, y, z) => 1.1 - 0.55 * between(0.02, 0.085, z - 0.4 * (y - 0.006)));
    }));
}

export const birdMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: DoubleSide });
birdMaterial.defines!.NO_WEATHER = '';
