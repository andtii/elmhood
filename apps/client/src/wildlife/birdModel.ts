// A small procedural bird in two rigid parts, so every bird is drawn by two InstancedMeshes: the
// body (with head, beak and tail) and one wing, hinged at the shoulder and used twice (the left one
// mirrored). Built in pale greys and tinted per kind by the instance colour. Facing -z, about
// 0.3 m long (a jackdaw; sparrows are the same model, scaled down).
import { BufferGeometry, Color, DoubleSide, MeshStandardMaterial, ConeGeometry } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell } from './shapes.ts';
import type { BirdKind } from './birds.ts';

/** Shoulder of the right wing in the bird's frame; the left one is mirrored in x. */
export const WING_ROOT: [number, number, number] = [0.035, 0.02, -0.02];

const BASE = new Color('#d8d8d8');
const NAPE = new Color('#f0f0f0');   // a jackdaw's grey nape, a sparrow's pale cheek
const BEAK = new Color('#2a2622');
const EYE = new Color('#e8e4d8');

/** Instance colour per kind: body and wings. */
export const TINT: Record<BirdKind, Color> = {
    jackdaw: new Color('#34363b'),
    sparrow: new Color('#8a6a4a'),
};
/** Drawn size per kind (a little larger than life, so they read from the ground). */
export const SIZE: Record<BirdKind, number> = { jackdaw: 1.6, sparrow: 1.0 };

export function birdBody(): BufferGeometry {
    const beak = painted(new ConeGeometry(0.012, 0.04, 5).rotateX(-Math.PI / 2).translate(0, 0.055, -0.15), BEAK);
    const tail = ell(0.035, 0.008, 0.07, 0, 0.0, 0.11, BASE, 6, 4);
    tail.rotateX(-0.15);
    return body([
        ell(0.045, 0.045, 0.085, 0, 0, 0, BASE, 8, 6),                 // body
        ell(0.037, 0.037, 0.04, 0, 0.045, -0.085, NAPE, 8, 6),         // head
        beak, tail,
        ell(0.008, 0.008, 0.008, 0.03, 0.055, -0.105, EYE, 5, 4),
        ell(0.008, 0.008, 0.008, -0.03, 0.055, -0.105, EYE, 5, 4),
        ell(0.006, 0.03, 0.006, 0.015, -0.05, 0.0, BEAK, 4, 3),  // legs
        ell(0.006, 0.03, 0.006, -0.015, -0.05, 0.0, BEAK, 4, 3),
    ]);
}

/** A wing reaching out along +x from its shoulder at the origin. */
export function birdWing(): BufferGeometry {
    return body([ell(0.1, 0.008, 0.045, 0.1, 0, 0.01, BASE, 8, 4)]);
}

export const birdMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: DoubleSide });
birdMaterial.defines!.NO_WEATHER = '';
