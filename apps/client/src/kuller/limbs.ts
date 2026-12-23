// Optional joints for activities that need a physical grip and planted shoes.
// The figure keeps its own hands, lower legs and shoes. Six links in one draw, or the two thighs alone.
import { CapsuleGeometry, Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Bone, type SkinnedMesh } from 'three';
import { painted } from '../world/painted.ts';
import { FB } from './figure.ts';
import { figureMaterial } from './material.ts';
import type { CharacterLook } from './look.ts';

const up = new Vector3(0, 1, 0);
const link = painted(new CapsuleGeometry(1, 4, 2, 8), '#ffffff');

export class Limbs {
    readonly mesh: InstancedMesh;
    private readonly bones: Bone[];
    private readonly delta = new Vector3();
    private readonly middle = new Vector3();
    private readonly scale = new Vector3();
    private readonly q = new Quaternion();
    private readonly matrix = new Matrix4();
    private readonly shoulder = new Vector3();
    private readonly elbow = new Vector3();
    private readonly hip = new Vector3();
    /** the figure's size: 1, a child 0.8 */
    readonly k: number;

    /** `arms: false`: the thighs alone, for a figure whose hands float as they do when it walks. */
    constructor(figure: SkinnedMesh, private readonly arms = true) {
        this.bones = figure.skeleton.bones;
        const look: CharacterLook = figure.userData.look;
        this.k = this.bones[FB.legR].position.x / .1;
        const sleeve = new Color(look.jacket), thigh = new Color(look.bottom === 'skirt' ? look.skin : look.trousers);
        this.mesh = new InstancedMesh(link, figureMaterial, arms ? 6 : 2);
        for (let i = 0; i < this.mesh.count; i++) this.mesh.setColorAt(i, arms && i < 4 ? sleeve : thigh);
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
            const knee = b[i ? FB.legR : FB.legL].position;
            if (this.arms) {
                const hand = b[i ? FB.handR : FB.handL].position;
                const shoulder = this.shoulder.set(.19 * s, k < .9 ? .48 : .7, 0).multiplyScalar(k).applyQuaternion(body.quaternion).add(body.position);
                const elbow = this.elbow.lerpVectors(shoulder, hand, .5);
                const bend = Math.sqrt(Math.max(.003, .095 * k * k - .25 * shoulder.distanceToSquared(hand)));
                elbow.x += s * bend * .62;
                elbow.z += bend * .69;
                elbow.y -= bend * .38;
                this.segment(i * 2, shoulder, elbow, .071 * k);
                this.segment(i * 2 + 1, elbow, hand, .058 * k);
            }
            this.hip.set(s * .088 * k, .012 * k, 0).add(body.position);
            this.segment(this.arms ? 4 + i : i, this.hip, knee, .08 * k);
        }
        this.mesh.instanceMatrix.needsUpdate = true;
    }

    dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); }
}

/** How far under a leg's pivot its shoe reaches, turned by `q` any way (the shoe an ellipsoid, figure.ts). `k`: the figure's size. */
export function underPivot(q: Quaternion, k: number): number {
    const { x, y, z, w } = q, a = 2 * (x * y + w * z), b = 1 - 2 * (x * x + z * z), c = 2 * (y * z - w * x);   // (what lifts, of the leg's own axes)
    return k * (.304 * b + .035 * c + Math.hypot(.082 * a, .058 * b, .12 * c));
}

/** A figure's shin with its shoe, from the knee to the sole, and its thigh (body units); and how far the shin leans at most (rad). */
const SHIN = .36, THIGH = .3, LEAN = .8;
/**
 * Puts a leg so that its sole is at `foot` (figure space), the knee forward between it and the hip at (`hipY`, `hipZ`).
 * Farther off than the leg is long the thigh (Limbs) reaches the rest. `k`: the figure's size.
 */
export function legTo(leg: Bone, hipY: number, hipZ: number, foot: { x: number; y: number; z: number }, k: number) {
    const up = hipY - foot.y, back = hipZ - foot.z, far = Math.max(.01, Math.hypot(up, back)), a = SHIN * k, b = THIGH * k;
    const bend = Math.acos(Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far))));
    const lean = Math.max(-LEAN, Math.min(LEAN, bend - Math.atan2(back, up)));
    leg.rotation.set(-lean, 0, 0);
    leg.position.set(foot.x, foot.y + underPivot(leg.quaternion, k), foot.z - a * Math.sin(lean));
}
