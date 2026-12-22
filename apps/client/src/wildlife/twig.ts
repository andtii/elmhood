// A leafy birch twig in a figure's right hand, held out to a moose (tame.ts): made the first time (kuller/avatar.ts).
import { IcosahedronGeometry, Mesh, Vector3, type Bone, type BufferGeometry } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, placed, rod } from '../world/painted.ts';

let made: BufferGeometry | null = null;
/** Along −z, as the figure faces: the stem and seven leaves. */
function shape() {
    const at = (z: number, x = 0, y = 0) => new Vector3(x, y, z), leaves = [[-0.2, 0.05], [-0.24, -0.05], [-0.31, 0.06], [-0.35, -0.055], [-0.42, 0.04], [-0.45, -0.03], [-0.5, 0]] as const;
    return joined([
        painted(rod(at(0.06), at(-0.5, 0, 0.05), 0.009), '#6d5236'),
        ...leaves.map(([z, x], i) => painted(placed(new IcosahedronGeometry(1, 0), [x, 0.03 - z * 0.06, z], [0.034, 0.008, 0.045], [0.3, x * 9, x * 5]), i % 2 ? '#6fa04a' : '#83b457')),
    ], true);
}

export class Twig {
    private readonly mesh: Mesh;
    constructor(hand: Bone, k: number) {
        this.mesh = new Mesh(made ??= shape(), figureMaterial);
        this.mesh.scale.setScalar(k);
        hand.add(this.mesh);
    }
    show(on: boolean) { this.mesh.visible = on; }
    dispose() { this.mesh.removeFromParent(); }
}
