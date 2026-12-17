// The pulka under a figure that sleds (kuller/animate.ts says how much it sits on one: `track.sled`):
// a red plastic tub with a rope at the front, hung on the figure's root bone and kept on the
// snow under it. Shared geometry, the figures' own material: one draw per sledding figure.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Mesh, TorusGeometry, type Bone } from 'three';
import { FB, type FigureDims } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted } from '../world/painted.ts';

const TUB = new Color('#d8342c'), RIM = new Color('#a8231d'), ROPE = new Color('#f2c230');

const made = new Map<number, BufferGeometry>();

/** The pulka for a figure of feature scale k: along -z (the way the figure faces), its sole at y = 0. */
export function pulka(k: number): BufferGeometry {
    const key = Math.round(k * 100);
    let g = made.get(key);
    if (g) return g;
    const L = 0.95 * k, W = 0.5 * k, H = 0.15 * k, t = 0.025 * k, back = 0.34 * k;   // back end behind the hip
    const mid = back - L / 2;
    g = joined([
        // the bottom, and the front curving up
        painted(new BoxGeometry(W, t, L - 0.16 * k).translate(0, t / 2, mid + 0.08 * k), TUB),
        painted(new BoxGeometry(W, t, 0.24 * k).rotateX(-0.75).translate(0, 0.08 * k, back - L + 0.08 * k), TUB),
        // the sides and the back
        painted(new BoxGeometry(t, H, L - 0.12 * k).translate(W / 2 - t / 2, H / 2, mid + 0.06 * k), TUB),
        painted(new BoxGeometry(t, H, L - 0.12 * k).translate(-W / 2 + t / 2, H / 2, mid + 0.06 * k), TUB),
        painted(new BoxGeometry(W, H, t).translate(0, H / 2, back - t / 2), TUB),
        // a rim along the top of the sides
        painted(new CylinderGeometry(0.014 * k, 0.014 * k, L - 0.12 * k, 6).rotateX(Math.PI / 2).translate(W / 2 - t / 2, H, mid + 0.06 * k), RIM),
        painted(new CylinderGeometry(0.014 * k, 0.014 * k, L - 0.12 * k, 6).rotateX(Math.PI / 2).translate(-W / 2 + t / 2, H, mid + 0.06 * k), RIM),
        // the rope, a loop at the front that the hands hold
        painted(new TorusGeometry(0.13 * k, 0.009 * k, 5, 16).scale(1, 0.5, 1).rotateX(Math.PI / 2 - 0.5).translate(0, 0.2 * k, back - L - 0.02 * k), ROPE),
    ]);
    made.set(key, g);
    return g;
}

/** One figure's pulka, made the first time it sleds. */
export class SledGear {
    private readonly mesh: Mesh;

    constructor(private readonly bones: Bone[], dims: FigureDims) {
        this.mesh = new Mesh(pulka(dims.k), figureMaterial);
        this.mesh.castShadow = true;
        bones[FB.root].add(this.mesh);
    }

    /** `sled` 0..1: how much the figure sits on it (it shows once it is mostly down). */
    update(sled: number) {
        this.mesh.visible = sled > 0.3;
        // the root goes down as the figure sits: the pulka stays on the snow
        this.mesh.position.y = -this.bones[FB.root].position.y;
    }

    dispose() { this.mesh.removeFromParent(); }
}
