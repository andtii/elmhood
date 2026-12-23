// What those who work in their gardens have in their hands (Gardeners.tsx), how it goes, and where on it the hands are: each one mesh in
// the figure's own frame (it faces −z), the watering can's water one more while it runs.
import { BoxGeometry, CylinderGeometry, Group, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector3, type Bone, type BufferGeometry } from 'three';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, placed, rod } from '../world/painted.ts';
import { sipAt } from './carry.ts';
import type { Work } from './yardwork.ts';

const WOOD = '#b98f5e', DARK = '#3a3d42', v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const box = (w: number, h: number, d: number, at: [number, number, number], c: string, turn: [number, number, number] = [0, 0, 0]) => painted(placed(new BoxGeometry(w, h, d), at, [1, 1, 1], turn), c);
/** A long handle: its top before the breast, its foot on the ground ahead. */
const TOP = v(0.16, 1.16, -0.3), FOOT = v(0.02, 0.05, -1.12);
const on = (k: number) => TOP.clone().lerp(FOOT, k);
const LONG = [on(0.1), on(0.46)] as const;

/** The cup before somebody at the garden's table, at their mouth, and as they walk with it; the hand a little out from it. */
const CUP = v(0.2, 0.74, -0.52), LIPS = v(0.03, 0.98, -0.33), CARRIED = v(0.24, 0.95, -0.3), GRIP = v(0.06, 0, 0.02);

type Tool = { make(): BufferGeometry; /** the right hand's place and the left's */ hands: readonly [Vector3, Vector3 | null] };
const TOOLS: Record<Work, Tool> = {
    rake: { hands: LONG, make: () => joined([painted(rod(TOP, FOOT, 0.014), WOOD), box(0.5, 0.025, 0.03, [0.02, 0.06, -1.12], '#c0523a'), ...[-3, -2, -1, 0, 1, 2, 3].map((k) => box(0.014, 0.07, 0.014, [0.02 + k * 0.077, 0.03, -1.14], '#c0523a'))]) },
    broom: { hands: LONG, make: () => joined([painted(rod(TOP, FOOT, 0.014), WOOD), box(0.42, 0.05, 0.07, [0.02, 0.1, -1.1], WOOD), box(0.42, 0.08, 0.06, [0.02, 0.045, -1.11], '#c9a35a')]) },
    shovel: { hands: LONG, make: () => joined([painted(rod(TOP, FOOT, 0.015), WOOD), box(0.12, 0.03, 0.03, [TOP.x, TOP.y, TOP.z], DARK), box(0.46, 0.02, 0.36, [0.02, 0.04, -1.26], '#4f6f95', [0.12, 0, 0]), box(0.46, 0.12, 0.02, [0.02, 0.1, -1.09], '#4f6f95', [-0.25, 0, 0])]) },
    can: {
        hands: [v(0.3, 0.86, -0.42), null],
        make: () => joined([
            painted(new CylinderGeometry(0.1, 0.11, 0.22, 10).translate(0.3, 0.64, -0.42), '#4e7d5b'), painted(rod(v(0.3, 0.58, -0.5), v(0.3, 0.78, -0.76), 0.016, 6), '#4e7d5b'),
            painted(new CylinderGeometry(0.045, 0.02, 0.04, 8).rotateX(-0.85).translate(0.3, 0.795, -0.78), '#43694e'),
            painted(rod(v(0.3, 0.74, -0.34), v(0.3, 0.86, -0.38), 0.012), '#43694e'), painted(rod(v(0.3, 0.86, -0.38), v(0.3, 0.86, -0.47), 0.014), '#43694e'), painted(rod(v(0.3, 0.86, -0.47), v(0.3, 0.74, -0.5), 0.012), '#43694e'),
        ]),
    },
    mower: {
        hands: [v(0.2, 0.93, -0.34), v(-0.2, 0.93, -0.34)],
        make: () => joined([
            box(0.44, 0.13, 0.56, [0, 0.2, -1.12], '#b5443a'), box(0.24, 0.12, 0.26, [0, 0.32, -1.16], DARK),
            ...[-1, 1].flatMap((s) => [
                ...[-1.34, -0.9].map((z) => painted(new CylinderGeometry(0.1, 0.1, 0.05, 10).rotateZ(Math.PI / 2).translate(s * 0.245, 0.1, z), DARK)),
                painted(rod(v(s * 0.2, 0.24, -0.86), v(s * 0.2, 0.93, -0.34), 0.014), DARK),
            ]),
            painted(rod(v(-0.24, 0.93, -0.34), v(0.24, 0.93, -0.34), 0.016), DARK),
        ]),
    },
    // the basket: carried before them, on the grass beside them while they hang things up
    wash: {
        hands: [v(0.29, 0.86, -0.38), v(-0.29, 0.86, -0.38)],
        make: () => joined([box(0.52, 0.03, 0.36, [0, 0.68, -0.38], '#5f8fa8'), ...[-1, 1].flatMap((s) => [box(0.02, 0.22, 0.38, [s * 0.27, 0.78, -0.38], '#5f8fa8', [0, 0, -s * 0.12]), box(0.54, 0.22, 0.02, [0, 0.78, -0.38 + s * 0.19], '#5f8fa8', [s * 0.12, 0, 0])]), box(0.46, 0.1, 0.32, [0, 0.8, -0.38], '#e8e4da')]),
    },
    sit: { hands: [CUP, null], make: () => joined([painted(new CylinderGeometry(0.042, 0.036, 0.095, 12), '#e9e2d2'), painted(new CylinderGeometry(0.037, 0.037, 0.004, 12).translate(0, 0.047, 0), '#4a3326'), painted(new TorusGeometry(0.026, 0.007, 5, 10).translate(0.055, 0, 0), '#e9e2d2')]) },
};
/** A piece of the washing between the hands. */
const cloth = () => painted(new BoxGeometry(0.46, 0.5, 0.012).translate(0, 1.48, -0.44), '#dfe6ea');
const shapes = new Map<Work | 'water' | 'cloth', BufferGeometry>();
const shapeOf = (k: Work | 'water' | 'cloth', make: () => BufferGeometry) => { let g = shapes.get(k); if (!g) shapes.set(k, g = make()); return g; };
/** The water out of the can: drops in a few rows that bend down, `DROP` m from one to the next. */
const DROP = 0.13;
const water = () => joined([-2, -1, 0, 1, 2].flatMap((k) => Array.from({ length: 6 }, (_, i) => {
    const down = (i + (k & 1) * 0.5) * DROP, ahead = 0.32 * Math.sqrt(down / 0.8);
    return painted(new SphereGeometry(1, 5, 4).scale(0.007, 0.024, 0.007).translate(0.3 + k * (0.016 + down * 0.05), 0.78 - down, -0.8 - ahead), '#9fcbe0');
})));

/** How many strokes one has made with it by `t` s, and how far into this one (the shovel's begins as it goes in, a rake's and a broom's as they are farthest out). */
export const strokesBy = (work: Work, t: number) => (t * (work === 'shovel' ? 1.9 : 2.7)) / (Math.PI * 2) - (work === 'shovel' ? 0 : 0.25);

const at = new Vector3(), m = new Matrix4();

export class Held {
    readonly group = new Group();
    private readonly mesh: Mesh;
    private readonly wet: Mesh | null;
    private up = 1;
    constructor(readonly work: Work) {
        this.mesh = new Mesh(shapeOf(work, TOOLS[work].make), figureMaterial);
        this.group.add(this.mesh);
        this.wet = work === 'can' ? new Mesh(shapeOf('water', water), figureMaterial) : work === 'wash' ? new Mesh(shapeOf('cloth', cloth), figureMaterial) : null;
        if (this.wet) this.group.add(this.wet);
    }
    /** `t`: s; `works`: at it (else carried); `bones`: the figure's, whose hands go where they hold it; `waves`: the right hand is theirs. */
    update(dt: number, t: number, works: boolean, bones: readonly Bone[], waves: boolean) {
        this.up += ((works ? 0 : 1) - this.up) * Math.min(1, dt * 5);
        const g = this.mesh, k = 1 - this.up, { work } = this, turn = t * (work === 'shovel' ? 1.9 : 2.7);
        g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
        if (work === 'sit') {
            const sip = sipAt(t, 0);
            g.position.copy(CUP).lerp(LIPS, sip).lerp(CARRIED, this.up);
            g.rotation.x = 0.7 * sip * k;
            if (!waves && (sip > 0 || this.up > 0.3)) bones[FB.handR]!.position.copy(g.position).add(GRIP);
            return;
        }
        if (work === 'wash') {
            g.position.set(0.62 * k, -0.66 * k, 0.1 * k);
            // (up to the line with it, and pegged there)
            this.wet!.visible = k > 0.5 && !waves;
            this.wet!.position.y = 0.05 * Math.sin(t * 1.3);
            for (const s of [-1, 1]) if (s < 0 || !waves) bones[s < 0 ? FB.handL : FB.handR]!.position.set(s * (0.29 - 0.08 * k), 0.86 + (0.86 + this.wet!.position.y) * k, -0.38 - 0.05 * k);
            return;
        }
        if (work === 'rake' || work === 'broom') {
            // towards them along the ground, out again a little over it
            const s = Math.sin(turn), lift = Math.max(0, Math.cos(turn)) * 0.07;
            g.position.set(0, lift * k + 0.16 * this.up, -0.16 * s * k + 0.12 * this.up);
            g.rotation.y = (work === 'broom' ? 0.3 * Math.sin(turn * 0.5) : 0.12 * Math.sin(turn * 0.23)) * k;
        } else if (work === 'shovel') {
            // in under the snow, up and off to the side
            const s = (turn / (Math.PI * 2)) % 1, push = Math.sin(Math.min(1, s / 0.4) * Math.PI / 2) * (s < 0.4 ? 1 : Math.max(0, 1 - (s - 0.4) / 0.3)), high = s < 0.4 ? 0 : Math.sin(((s - 0.4) / 0.6) * Math.PI);
            g.position.set(0, 0.3 * high * k + 0.16 * this.up, (0.1 - 0.3 * push) * k + 0.12 * this.up);
            g.rotation.y = 0.75 * high * k;
        } else if (work === 'can') {
            // tipped round the hand
            g.rotation.x = -0.45 * k;
            const h = TOOLS.can.hands[0], c = Math.cos(g.rotation.x), s = Math.sin(g.rotation.x);
            g.position.set(0, h.y - (h.y * c - h.z * s), h.z - (h.y * s + h.z * c));
        }
        if (this.wet) { this.wet.visible = k > 0.8; this.wet.position.y = -DROP * ((t * 5) % 1); }
        g.updateMatrix();
        m.copy(g.matrix);
        const [r, l] = TOOLS[work].hands;
        if (!waves) bones[FB.handR]!.position.copy(at.copy(r).applyMatrix4(m));
        if (l) bones[FB.handL]!.position.copy(at.copy(l).applyMatrix4(m));
    }
    set shadow(on: boolean) { this.mesh.castShadow = on; }
}
