// What a Kuller figure wears on a lit track (track.ts): a headband for jogging, and for skiing a
// pair of classic skis under the shoes and a pole in each hand. Hung on the figure's bones, so
// it moves with the figure (kuller/animate.ts says how much of each it wears: `track`), for the
// local player and the others alike. Shared geometry, the figures' own material: a few draws.
import { BufferGeometry, Color, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, type Bone, BoxGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FB, type FigureDims } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';

const DEPTH = 0.88;                       // the figure's capsule is this much flatter front to back
const BAND = new Color('#e8553e'), BAND_STRIPE = new Color('#f6efe4');
const SKI = new Color('#2f6fd6'), SKI_EDGE = new Color('#1c2a44'), BINDING = new Color('#2b2b30');
const POLE = new Color('#c9ced6'), GRIP = new Color('#1c1c22'), BASKET = new Color('#2b2b30');
/** A classic ski: this long (m, adult), the binding a little behind its middle. */
const SKI_LEN = 1.95, SKI_FRONT = 1.05, POLE_LEN = 1.38;

function coloured(g: BufferGeometry, c: Color) {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    return g.index ? g.toNonIndexed() : g;
}

type Parts = { ski: BufferGeometry; pole: BufferGeometry };
let parts: Parts | null = null;
const bands = new Map<number, BufferGeometry>();

/** The headband round the capsule at the forehead, for a figure of feature scale k. */
function band(dims: FigureDims): BufferGeometry {
    const key = Math.round(dims.k * 100);
    let g = bands.get(key);
    if (g) return g;
    const { k, top, R } = dims, y = top - 0.15 * k, yc = top - R;
    const r = Math.sqrt(Math.max(R * R - (y - yc) ** 2, 0)) + 0.006 * k;
    const ring = (rr: number, tube: number, c: Color, dy: number) =>
        coloured(new TorusGeometry(rr, tube, 6, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, y + dy, 0), c);
    g = mergeGeometries([ring(r, 0.03 * k, BAND, 0), ring(r + 0.012 * k, 0.007 * k, BAND_STRIPE, 0)])!;
    g.translate(0, -dims.hip, 0);      // hung on the body's bone, whose origin is at the hip
    bands.set(key, g);
    return g;
}

function shared(): Parts {
    if (parts) return parts;
    // the ski along -z (forward), its sole at y = 0, the tip turned up
    const w = 0.055, th = 0.022, tip = 0.16;
    const ski = mergeGeometries([
        coloured(new BoxGeometry(w, th, SKI_LEN - tip).translate(0, th / 2, (SKI_LEN - tip) / 2 - SKI_FRONT + tip), SKI),
        coloured(new BoxGeometry(w, th, tip).rotateX(-0.45).translate(0, th / 2 + 0.035, -SKI_FRONT + tip / 2), SKI),
        coloured(new BoxGeometry(w + 0.004, th * 0.5, SKI_LEN - tip).translate(0, th * 0.25, (SKI_LEN - tip) / 2 - SKI_FRONT + tip), SKI_EDGE),
        coloured(new BoxGeometry(w * 1.3, 0.03, 0.12).translate(0, th + 0.015, -0.12), BINDING),
    ])!;
    // the pole down from the grip (at the origin) along -y
    const pole = mergeGeometries([
        coloured(new CylinderGeometry(0.009, 0.007, POLE_LEN, 6).translate(0, -POLE_LEN / 2, 0), POLE),
        coloured(new CylinderGeometry(0.018, 0.016, 0.14, 8).translate(0, -0.02, 0), GRIP),
        coloured(new CylinderGeometry(0.045, 0.045, 0.01, 10).translate(0, -POLE_LEN + 0.09, 0), BASKET),
        coloured(new SphereGeometry(0.008, 6, 4).translate(0, -POLE_LEN, 0), GRIP),
    ])!;
    return parts = { ski, pole };
}

export type TrackPose = { jog: number; ski: number; puff: number; stride: number };

/** One figure's track gear, made the first time it is worn. */
export class TrackGear {
    private readonly band: Mesh;
    private readonly skis: Group[] = [];
    private readonly poles: Mesh[] = [];

    constructor(private readonly bones: Bone[], private readonly dims: FigureDims) {
        const p = shared();
        this.band = new Mesh(band(dims), figureMaterial);
        bones[FB.body].add(this.band);
        for (const [i, bone] of [FB.legR, FB.legL].entries()) {
            // the ski hangs at the foot; its group turns back what the leg turns, so it lies flat
            const g = new Group(), m = new Mesh(p.ski, figureMaterial);
            m.castShadow = true;
            m.position.set(0, 0, -0.035 * dims.k);
            m.scale.setScalar(dims.k);
            g.add(m);
            g.position.y = -dims.leg + 0.005;
            bones[bone].add(g);
            this.skis[i] = g;
            const pole = new Mesh(p.pole, figureMaterial);
            pole.castShadow = true;
            pole.scale.setScalar(dims.k);
            bones[i === 0 ? FB.handR : FB.handL].add(pole);
            this.poles[i] = pole;
        }
        this.update({ jog: 0, ski: 0, puff: 0, stride: 0 });
    }

    update(t: TrackPose) {
        this.band.visible = t.jog > 0.3 || t.ski > 0.3;
        const skis = t.ski > 0.3;
        for (let i = 0; i < 2; i++) {
            const ski = this.skis[i], pole = this.poles[i];
            ski.visible = skis; pole.visible = skis;
            if (!skis) continue;
            const leg = this.bones[i === 0 ? FB.legR : FB.legL];
            ski.rotation.x = -leg.rotation.x;
            // the pole leans back from the hand, more as the hand pushes back past the hip
            const hand = this.bones[i === 0 ? FB.handR : FB.handL];
            const back = (hand.position.z - (-0.05 * this.dims.k)) / (0.3 * this.dims.k);
            pole.rotation.set(-(0.28 + 0.32 * Math.max(0, back)), 0, (i === 0 ? 1 : -1) * 0.06);
        }
    }

    dispose() {
        this.band.removeFromParent();
        for (const s of this.skis) s.removeFromParent();
        for (const p of this.poles) p.removeFromParent();
    }
}
