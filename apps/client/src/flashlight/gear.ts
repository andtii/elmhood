// The flashlight in a figure's right hand, made the first time it is lit (kuller/avatar.ts).
import { Color, CylinderGeometry, Mesh, MeshBasicMaterial, CircleGeometry, type Bone, type BufferGeometry } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted } from '../world/painted.ts';

let body: BufferGeometry | null = null, glass: BufferGeometry | null = null;
const lit = new MeshBasicMaterial({ color: new Color(1.6, 1.5, 1.25), toneMapped: false });

export class Torch {
    private readonly mesh: Mesh;
    constructor(hand: Bone, k: number) {
        // along -z, as the figure faces: the handle, the wider head, its glass
        const along = (r0: number, r1: number, l: number, z: number) => new CylinderGeometry(r0, r1, l, 10).rotateX(-Math.PI / 2).translate(0, 0, z);
        body ??= joined([painted(along(0.022, 0.022, 0.17, -0.04), '#2f6fd6'), painted(along(0.042, 0.024, 0.07, -0.16), '#f2c14e')]);
        glass ??= new CircleGeometry(0.037, 12).rotateY(Math.PI).translate(0, 0, -0.197);
        this.mesh = new Mesh(body, figureMaterial);
        this.mesh.add(new Mesh(glass, lit));
        this.mesh.scale.setScalar(k);
        hand.add(this.mesh);
    }
    show(on: boolean) { this.mesh.visible = on; }
    dispose() { this.mesh.removeFromParent(); }
}
