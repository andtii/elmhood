// The umbrellas of the townsfolk: one shape in a few colours.
import { Color, CylinderGeometry, Mesh, SphereGeometry, type BufferGeometry } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted } from '../world/painted.ts';

export const BROLLY = ['#2E3A5C', '#C9503A', '#26304A', '#6FB3D2', '#F2C14E', '#3a3a3f'].map((c) => new Color(c));
/** Where the hand holds it (m, right of and in front of the walker's middle, above the ground). */
export const GRIP = { x: 0.3, y: 0.98, z: -0.16 };

/** Over a walker's head, its stick by their right hand; its dome in `colour`. */
export function umbrellaShape(colour: Color): BufferGeometry {
    const dome = () => new SphereGeometry(0.8, 10, 3, 0, Math.PI * 2, 0, Math.PI * 0.27).scale(1, 0.75, 1).translate(0, 1.76, 0);
    // its inside: the same triangles, the other way round
    const under = dome();
    const i = under.index!.array as Uint16Array | Uint32Array;
    for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; }
    const nn = under.attributes.normal.array as Float32Array;
    for (let k = 0; k < nn.length; k++) nn[k] = -nn[k];
    const g = joined([
        painted(dome(), colour), painted(under.translate(0, -0.01, 0), colour.clone().multiplyScalar(0.7)),
        painted(new CylinderGeometry(0.012, 0.012, 1.44, 5).translate(0, 1.67, 0), new Color('#4a4a4f')),
    ]);
    // tilted a little, over the head
    return g.translate(0, -GRIP.y, 0).rotateZ(0.16).translate(GRIP.x, GRIP.y, GRIP.z);
}

const shapes = new Map<number, BufferGeometry>();
export function makeUmbrella(seed: number): Mesh {
    const i = seed % BROLLY.length;
    let g = shapes.get(i);
    if (!g) shapes.set(i, g = umbrellaShape(BROLLY[i]));
    const m = new Mesh(g, figureMaterial);
    m.castShadow = true;
    return m;
}
