// The phone in the hand of somebody else who takes a selfie (kuller/avatar.ts), as the others see it.
import { BoxGeometry, CylinderGeometry, Mesh, type Bone, type BufferGeometry } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted } from '../world/painted.ts';

let body: BufferGeometry | null = null;
/** A phone round the hand that holds it upright: its screen to the face, the lens away from it. */
export const phoneShape = () => body ??= joined([
    painted(new BoxGeometry(0.09, 0.17, 0.014).translate(0, 0.07, -0.05), '#26304A'),
    painted(new BoxGeometry(0.076, 0.15, 0.004).translate(0, 0.07, -0.042), '#BFE3F2'),
    painted(new CylinderGeometry(0.012, 0.012, 0.006, 8).rotateX(Math.PI / 2).translate(0.025, 0.13, -0.059), '#F6EFE4'),
]);

export class Phone {
    private readonly mesh: Mesh;
    constructor(hand: Bone, k: number) {
        this.mesh = new Mesh(phoneShape(), figureMaterial);
        this.mesh.scale.setScalar(k);
        hand.add(this.mesh);
    }
    show(on: boolean) { this.mesh.visible = on; }
    dispose() { this.mesh.removeFromParent(); }
}
