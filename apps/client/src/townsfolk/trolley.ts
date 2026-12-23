// The post's trolley: a bag on two wheels that they pull behind them, and the letter that goes from it into the mailbox. In the
// figure's own frame (it faces -z), one mesh for the trolley and one small one for the letter while it is in the hand.
import { BoxGeometry, CylinderGeometry, Group, Mesh, TorusGeometry, Vector3, type Bone, type BufferGeometry } from 'three';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, placed, rod } from '../world/painted.ts';
import { letterAt } from './post.ts';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const STEEL = '#8d939a', DARK = '#33363c', BAG = '#5d6b4a', FLAP = '#4b573c';
/** Its axle, and the grip at the top of its handle, from the axle, upright. */
const AXLE = v(-0.36, 0.13, 0.62), GRIP = v(0, 0.86, -0.1);
/** It leans this much forward to the hand when pulled (radians); and where the hands go: into the bag, to the slot of the box. */
const LEAN = 0.5, IN_BAG = v(-0.02, 0.72, 0.28), SLOT = v(0.08, 1.14, -0.43);

let bag: BufferGeometry | null = null, paper: BufferGeometry | null = null;
const box = (w: number, h: number, d: number, at: [number, number, number], c: string) => painted(placed(new BoxGeometry(w, h, d), at, [1, 1, 1], [0, 0, 0]), c);
const bagShape = () => (bag ??= joined([
    ...[-1, 1].flatMap((s) => [
        painted(new TorusGeometry(0.105, 0.028, 6, 14).rotateY(Math.PI / 2).translate(s * 0.2, 0, 0), DARK),
        painted(new CylinderGeometry(0.03, 0.03, 0.05, 8).rotateZ(Math.PI / 2).translate(s * 0.2, 0, 0), STEEL),
        painted(rod(v(s * 0.13, 0, -0.04), v(s * 0.13, 0.84, -0.1), 0.012), STEEL),
    ]),
    painted(rod(v(-0.2, 0, 0), v(0.2, 0, 0), 0.012), STEEL),
    painted(rod(v(-0.14, 0.86, -0.1), v(0.14, 0.86, -0.1), 0.02), DARK),
    box(0.34, 0.46, 0.24, [0, 0.28, 0.08], BAG), box(0.37, 0.05, 0.27, [0, 0.53, 0.08], FLAP), box(0.37, 0.14, 0.02, [0, 0.45, 0.21], FLAP),
    box(0.3, 0.03, 0.2, [0, 0.03, 0.08], DARK),
    // the letters that stick up out of its open front
    ...[0, 1, 2].map((i) => box(0.2 - i * 0.03, 0.1, 0.012, [0.02 * i - 0.02, 0.58, -0.02 + i * 0.03], i === 1 ? '#e9dfc8' : '#f4f1ea')),
]));
const letter = () => (paper ??= box(0.2, 0.13, 0.008, [0, 0.03, -0.06], '#f7f4ec').rotateX(-1.35));

const p = new Vector3();
const smooth = (u: number) => u * u * (3 - 2 * u);

export class Trolley {
    readonly group = new Group();
    /** where it stands beside the walker, for what is dark under it (company.ts) */
    readonly x = AXLE.x; readonly z = AXLE.z;
    /** since how long they stand at a mailbox (ms), or -1 */
    at = -1;
    private readonly cart = new Mesh(bagShape(), figureMaterial);
    private readonly post = new Mesh(letter(), figureMaterial);
    private lean = LEAN;
    constructor(private readonly bones: readonly Bone[]) {
        this.cart.castShadow = true;
        this.cart.position.copy(AXLE);
        this.post.visible = false;
        this.group.add(this.cart, this.post);
    }
    update(dt: number, _speed: number) {
        const stands = this.at >= 0, right = this.bones[FB.handR], left = this.bones[FB.handL];
        // pulled at a lean, stood upright at a box
        this.lean += ((stands ? 0.06 : LEAN) - this.lean) * Math.min(1, dt * 6);
        this.cart.rotation.x = -this.lean;
        const c = Math.cos(this.lean), s = Math.sin(this.lean);
        if (left) left.position.set(AXLE.x + GRIP.x, AXLE.y + GRIP.y * c + GRIP.z * s, AXLE.z + GRIP.z * c - GRIP.y * s);
        const how = stands ? letterAt(this.at) : 0;
        this.post.visible = how > 1 && how < 2;
        if (!right || how <= 0) return;
        // from where the hand is to the bag, on to the slot, and back
        if (how < 1) right.position.lerp(IN_BAG, smooth(Math.min(1, how * 1.6)));
        else if (how < 2) right.position.copy(p.lerpVectors(IN_BAG, SLOT, smooth(how - 1)));
        else right.position.copy(p.lerpVectors(SLOT, right.position, smooth(how - 2)));
        this.post.position.copy(right.position);
    }
    dispose() { /* (both shapes are everybody's) */ }
}
