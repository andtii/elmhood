// Optional joints for activities that need a physical grip and planted shoes.
// The figure keeps its own hands, lower legs and shoes. Six links in one draw.
import { CapsuleGeometry, Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Bone, type SkinnedMesh } from 'three';
import { painted } from '../world/painted.ts';
import { FB } from './figure.ts';
import { figureMaterial } from './material.ts';
import type { CharacterLook } from './look.ts';

const up = new Vector3(0, 1, 0);
const link = painted(new CapsuleGeometry(1, 4, 2, 8), '#ffffff');

export class Limbs {
    readonly mesh = new InstancedMesh(link, figureMaterial, 6);
    private readonly bones: Bone[];
    private readonly delta = new Vector3();
    private readonly middle = new Vector3();
    private readonly scale = new Vector3();
    private readonly q = new Quaternion();
    private readonly matrix = new Matrix4();
    private readonly shoulder = new Vector3();
    private readonly elbow = new Vector3();
    private readonly hip = new Vector3();
    private readonly k: number;

    constructor(figure: SkinnedMesh) {
        this.bones = figure.skeleton.bones;
        const look: CharacterLook = figure.userData.look;
        this.k = this.bones[FB.legR].position.x / .1;
        const sleeve = new Color(look.jacket), thigh = new Color(look.bottom === 'skirt' ? look.skin : look.trousers);
        for (let i = 0; i < 6; i++) this.mesh.setColorAt(i, i < 4 ? sleeve : thigh);
        this.mesh.castShadow = true;
        this.mesh.frustumCulled = false;
        this.bones[FB.root].add(this.mesh);
    }

    private segment(i: number, a: Vector3, b: Vector3, r: number) {
        this.delta.subVectors(b, a);
        const length = this.delta.length();
        this.q.setFromUnitVectors(up, this.delta.normalize());
        this.middle.lerpVectors(a, b, .5);
        this.scale.set(r, (length + r * 1.45) / 6, r);
        this.mesh.setMatrixAt(i, this.matrix.compose(this.middle, this.q, this.scale));
    }

    /** In figure space. Bend the elbow out and back, letting the shirt lead the hand. */
    update() {
        const b = this.bones, body = b[FB.body], k = this.k;
        for (let i = 0; i < 2; i++) {
            const s = i ? 1 : -1;
            const hand = b[i ? FB.handR : FB.handL].position;
            const knee = b[i ? FB.legR : FB.legL].position;
            const shoulder = this.shoulder.set(.19 * s, k < .9 ? .48 : .7, 0).multiplyScalar(k).applyQuaternion(body.quaternion).add(body.position);
            const elbow = this.elbow.lerpVectors(shoulder, hand, .5);
            const bend = Math.sqrt(Math.max(.003, .095 * k * k - .25 * shoulder.distanceToSquared(hand)));
            elbow.x += s * bend * .62;
            elbow.z += bend * .69;
            elbow.y -= bend * .38;
            this.segment(i * 2, shoulder, elbow, .071 * k);
            this.segment(i * 2 + 1, elbow, hand, .058 * k);
            this.hip.set(s * .088 * k, .012 * k, 0).add(body.position);
            this.segment(4 + i, this.hip, knee, .08 * k);
        }
        this.mesh.instanceMatrix.needsUpdate = true;
    }

    dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); }
}
