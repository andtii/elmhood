// What a Kuller figure wears on the ice (rink.ts): skates on the shoes, a helmet and a striped scarf
// whose two ends flutter behind, more the faster it goes. Hung on the figure's bones, so it moves
// with the figure (kuller/animate.ts says how much it skates: `track.skate`), for the local player
// and the others alike. The colours follow from the figure's seed, so everyone sees the same.
// Shared geometry, the figures' own material: a few draws.
import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, SphereGeometry, TorusGeometry, type Bone } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FB, type FigureDims } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { SKATE_STAND } from '../kuller/animate.ts';

const DEPTH = 0.88;                       // the figure's capsule is this much flatter front to back
const BOOT = new Color('#f4f1ea'), BLADE = new Color('#c9ced6'), LACE = new Color('#2b2b30');
const HELMETS = ['#d6413a', '#2f6fd6', '#f2c230', '#f4f4f0', '#2b2b30', '#3aa35b'].map((c) => new Color(c));
const SCARVES: [string, string][] = [['#d6413a', '#f4f1ea'], ['#2f6fd6', '#f2c230'], ['#3aa35b', '#f4f1ea'], ['#8a3fb8', '#f2a3c8'], ['#f08a24', '#2b2b30']];
/** The scarf's ends: this many pieces each, this long (m, adult). */
const PIECES = 4, PIECE = 0.075;

function coloured(g: BufferGeometry, c: Color) {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    return g.index ? g.toNonIndexed() : g;
}

const made = new Map<string, BufferGeometry>();
/** A geometry made once for its key (the figure's size and colours). */
function once(key: string, make: () => BufferGeometry) {
    let g = made.get(key);
    if (!g) made.set(key, g = make());
    return g;
}

/** A skate under the foot: the boot over the shoe and the blade under it, its top at y = 0. */
const skate = (k: number) => once(`skate:${k}`, () => mergeGeometries([
    coloured(new BoxGeometry(0.13, 0.12, 0.27).translate(0, -0.06, -0.03), BOOT),
    coloured(new BoxGeometry(0.135, 0.012, 0.2).translate(0, -0.03, -0.05), LACE),
    coloured(new BoxGeometry(0.014, SKATE_STAND / k, 0.32).translate(0, -0.12 - SKATE_STAND / k / 2, -0.03), BLADE),
])!.scale(k, k, k));

/** The helmet over the top of the capsule, with a band round its rim. */
const helmet = (d: FigureDims, c: number) => once(`helmet:${d.k}:${c}`, () => {
    const { k, top, R } = d, yc = top - R;
    const shell = new SphereGeometry(R + 0.03 * k, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 1, DEPTH).translate(0, yc + 0.01 * k, 0);
    const rim = new TorusGeometry(R * Math.sin(Math.PI * 0.42) + 0.03 * k, 0.012 * k, 6, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH)
        .translate(0, yc + 0.01 * k + (R + 0.03 * k) * Math.cos(Math.PI * 0.42), 0);
    const g = mergeGeometries([coloured(shell, HELMETS[c]), coloured(rim, new Color('#1c1c22'))])!;
    return g.translate(0, -d.hip, 0);      // hung on the body's bone, whose origin is at the hip
});

/** The scarf round the neck (where the jacket ends), in its two stripes. */
const collar = (d: FigureDims, s: number) => once(`collar:${d.k}:${s}`, () => {
    const { k, top, R } = d, y = top - 0.53 * k + 0.03 * k;
    const [a, b] = SCARVES[s].map((c) => new Color(c));
    const g = mergeGeometries([
        coloured(new TorusGeometry(R + 0.02 * k, 0.045 * k, 8, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, y, 0), a),
        coloured(new TorusGeometry(R + 0.035 * k, 0.012 * k, 6, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, y + 0.025 * k, 0), b),
    ])!;
    return g.translate(0, -d.hip, 0);
});

/** One piece of a scarf's end, hanging down from its top at the origin. */
const piece = (k: number, s: number, i: number) => once(`piece:${k}:${s}:${i % 2}`, () =>
    coloured(new BoxGeometry(0.08 * k, PIECE * k, 0.018 * k).translate(0, -PIECE * k / 2, 0), new Color(SCARVES[s][i % 2])));

export type SkatePose = { skate: number };

/** One figure's skating gear, made the first time it skates. */
export class SkateGear {
    private readonly skates: Mesh[] = [];
    private readonly helmet: Mesh;
    private readonly collar: Mesh;
    /** each end of the scarf: its pieces, each hung on the one before */
    private readonly ends: Group[][] = [];
    private t: number;

    constructor(bones: Bone[], private readonly dims: FigureDims, private readonly seed = 0) {
        const { k, top, R } = dims, s = Math.floor(seed * 997) % SCARVES.length, c = Math.floor(seed * 7919) % HELMETS.length;
        this.t = seed * 10;
        for (const bone of [FB.legR, FB.legL]) {
            const m = new Mesh(skate(k), figureMaterial);
            m.castShadow = true;
            m.position.y = -dims.leg + 0.12 * k;
            bones[bone].add(m);
            this.skates.push(m);
        }
        this.helmet = new Mesh(helmet(dims, c), figureMaterial);
        this.collar = new Mesh(collar(dims, s), figureMaterial);
        bones[FB.body].add(this.helmet, this.collar);
        // two ends hanging from the back of the neck, a little apart
        const y = top - 0.53 * k + 0.01 * k - dims.hip;
        for (const side of [-1, 1]) {
            const chain: Group[] = [];
            let parent: Group | Bone = bones[FB.body];
            for (let i = 0; i < PIECES; i++) {
                const g = new Group();
                if (i === 0) g.position.set(side * 0.05 * k, y, (R + 0.04 * k) * DEPTH);
                else g.position.y = -PIECE * k;
                const m = new Mesh(piece(k, s, i + (side > 0 ? 1 : 0)), figureMaterial);
                m.castShadow = true;
                g.add(m);
                parent.add(g);
                chain.push(g);
                parent = g;
            }
            this.ends.push(chain);
        }
        this.update({ skate: 0 }, 0, 0);
    }

    /** `speed` m/s: the scarf's ends lift behind and flutter with it. */
    update(p: SkatePose, dt: number, speed: number) {
        const on = p.skate > 0.3;
        for (const m of this.skates) m.visible = on;
        this.helmet.visible = on;
        this.collar.visible = on;
        for (const e of this.ends) e[0].visible = on;
        if (!on) return;
        this.t += dt;
        const v = Math.min(Math.abs(speed), 9), lift = 0.12 + 0.16 * v, flap = 0.08 + 0.05 * v;
        this.ends.forEach((chain, j) => chain.forEach((g, i) => {
            // the first piece lifts away from the back; the ones after it ripple, more towards the end
            const w = Math.sin(this.t * (7 + 0.8 * v) - i * 1.1 + j * 1.7 + this.seed * 9);
            g.rotation.x = -(i === 0 ? Math.min(lift, 1.3) : 0.12 * lift) - flap * (0.4 + 0.3 * i) * w;
            g.rotation.z = (j === 0 ? -1 : 1) * 0.06 * v / 9 + 0.05 * flap * i * Math.cos(this.t * 5.3 + i + j);
        }));
    }

    dispose() {
        for (const m of this.skates) m.removeFromParent();
        this.helmet.removeFromParent();
        this.collar.removeFromParent();
        for (const e of this.ends) e[0].removeFromParent();
    }
}
