// What the townsfolk have in their hands or on their backs: a bag from the shop they have been to, a cup from the café, a school bag.
// What somebody carries follows from their walks (plan.ts `holds`), so it is the same for everybody. Drawn near by only, all of a kind in one
// draw call, in the figures' own material; plain things, with nobody's name on them.
import { BoxGeometry, Color, CylinderGeometry, Matrix4, TorusGeometry, Vector3, type Bone, type BufferGeometry, type Group } from 'three';
import { LITE } from '../device.ts';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { Pool, WHITE } from '../wildlife/pool.ts';
import { joined, painted, placed } from '../world/painted.ts';
import { phoneShape } from '../selfie/gear.ts';
import type { Holds } from './plan.ts';

/** What is drawn of it, and the phone somebody looks at on the way (pauses.ts). */
export type Thing = Holds | 'phone';

/** Nobody sees what is carried farther off than this (m). */
export const SEEN = LITE ? 28 : 40;

const box = (w: number, h: number, d: number, at: [number, number, number], c: string) => painted(placed(new BoxGeometry(w, h, d), at, [1, 1, 1], [0, 0, 0]), c);
const LIGHT = '#ffffff', SHADE = '#d2d2d2', DEEP = '#8f8f8f';
/** Round the hand that holds it, but the school bag: round the body's middle, on the back of a grown one. White takes its own colour. */
const SHAPES: Record<Thing, () => BufferGeometry> = {
    bag: () => joined([
        // a little wider at the top, its mouth dark, two handles up into the hand
        painted(new CylinderGeometry(0.205, 0.175, 0.3, 4, 1).rotateY(Math.PI / 4).scale(0.42, 1, 0.95).translate(0, -0.27, 0), LIGHT),
        box(0.1, 0.004, 0.25, [0, -0.119, 0], '#5b5148'),
        ...[-1, 1].map((s) => painted(new TorusGeometry(0.06, 0.007, 4, 9, Math.PI).rotateY(Math.PI / 2).scale(1, 1.9, 1).translate(s * 0.03, -0.12, 0), SHADE)),
    ]),
    cup: () => joined([
        painted(new CylinderGeometry(0.041, 0.03, 0.11, 12).translate(0, 0.05, -0.05), '#f3efe6'), painted(new CylinderGeometry(0.0405, 0.0355, 0.05, 12).translate(0, 0.047, -0.05), LIGHT),
        painted(new CylinderGeometry(0.038, 0.044, 0.014, 12).translate(0, 0.111, -0.05), '#3b3431'),
    ]),
    pack: () => joined([
        box(0.3, 0.36, 0.13, [0, 0.28, 0.275], LIGHT), box(0.27, 0.05, 0.11, [0, 0.475, 0.27], LIGHT), box(0.23, 0.17, 0.05, [0, 0.2, 0.36], SHADE), box(0.24, 0.02, 0.055, [0, 0.29, 0.361], DEEP),
        ...[-1, 1].flatMap((s) => [box(0.045, 0.3, 0.02, [s * 0.11, 0.38, -0.218], DEEP), box(0.045, 0.02, 0.44, [s * 0.11, 0.535, 0], DEEP)]),
    ]).translate(0, 0.16, 0),
    phone: phoneShape,
};
const TINTS: Record<Thing, readonly Color[]> = {
    bag: ['#c79a63', '#c79a63', '#e9e4d8', '#8a9a7b', '#b7694f', '#5f7487'].map((c) => new Color(c)),
    cup: ['#9a6a43', '#7a4f3a', '#5f7487'].map((c) => new Color(c)),
    pack: ['#b5443a', '#3f6f8f', '#5e7d4a', '#d19a3c', '#6d5a8a', '#33424f'].map((c) => new Color(c)),
    phone: [WHITE],
};

/** Where the hand with the cup is, and before the mouth (a grown one's); how often one drinks, and for how long (s). */
const REST = new Vector3(0.2, 0.98, -0.27), MOUTH = new Vector3(0.05, 1.3, -0.3), EVERY = 13, SIP = 2.4;
/** Where the hand with the phone is. */
const READ = new Vector3(0.09, 1.02, -0.36);
/** How far the cup is on its way to the mouth, `t` s on (0..1). */
export function sipAt(t: number, seed: number): number {
    const u = (((t + (seed % 97) * 1.7) % EVERY) + EVERY) % EVERY / SIP;
    return u >= 1 ? 0 : Math.min(1, Math.sin(u * Math.PI) * 1.5);
}

const m = new Matrix4(), off = new Matrix4();

export class Carried {
    private readonly pools: Partial<Record<Thing, Pool>> = {};
    constructor(private readonly root: Group) {}
    /** The hand that holds a cup or a phone goes where it holds it; after the figure has moved. `size`: a child's 0.8. */
    hold(what: Thing, bones: readonly Bone[], t: number, seed: number, size = 1) {
        if (what === 'phone') bones[FB.handR]?.position.copy(READ).multiplyScalar(size);
        if (what === 'cup') bones[FB.handR]?.position.lerpVectors(REST, MOUTH, sipAt(t, seed));
    }
    /** What somebody carries, in this picture; `child`: a smaller one's; `right`: a bag in the right hand, where a shoulder bag hangs on the left. */
    push(what: Thing, bones: readonly Bone[], t: number, seed: number, child: boolean, right = false) {
        const bone = bones[what === 'pack' ? FB.body : what === 'cup' || what === 'phone' || right ? FB.handR : FB.handL];
        if (!bone) return;
        bone.updateWorldMatrix(true, false);
        m.copy(bone.matrixWorld);
        const k = child ? 0.8 : 1;
        if (what === 'cup') m.multiply(off.makeRotationX(0.75 * sipAt(t, seed)));
        else if (what === 'phone') m.multiply(off.makeRotationX(-0.6));
        // (a bag swings a little after the hand)
        else if (what === 'bag') m.multiply(off.makeRotationX(Math.max(-0.2, Math.min(0.2, -bone.position.z * 1.2))));
        if (child) m.multiply(off.makeScale(k, k, k));
        const pool = this.pools[what] ??= new Pool(SHAPES[what](), figureMaterial, this.root, 8, true);
        pool.push(m, TINTS[what][seed % TINTS[what].length] ?? WHITE);
    }
    flush() { for (const p of Object.values(this.pools)) p.flush(); }
    dispose() { for (const p of Object.values(this.pools)) p.dispose(); }
}
