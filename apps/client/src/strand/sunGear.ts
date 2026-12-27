// What everybody on the beach has: a big straw hat and a glass of soda full of ice (kuller/avatar.ts, made the first
// time a figure is there). On top of their own clothes and hat, and off again as they leave.
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, Vector3, type Bone, type BufferGeometry } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { FB, type FigureDims } from '../kuller/figure.ts';
import { joined, painted, placed, rod } from '../world/painted.ts';

const STRAW = '#e8c77a', BAND = '#c9503a', SODA = '#f0662c';
let hatShape: BufferGeometry | null = null, full: BufferGeometry | null = null, cubes: BufferGeometry | null = null, wall: BufferGeometry | null = null;
const glassy = new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, roughness: 0.06, emissive: '#ffffff', emissiveIntensity: 0.12, depthWrite: false });
const icy = new MeshStandardMaterial({ color: '#f4fcff', emissive: '#cdeef8', emissiveIntensity: 0.35, transparent: true, opacity: 0.8, roughness: 0.15, flatShading: true });
glassy.defines = { NO_WEATHER: '' }; icy.defines = { NO_WEATHER: '' };

/** Round the head's middle, for a head of radius 0.24: a high crown (there may be a bobble or a bun in it) and a wide brim, a little lower at its edge. */
function hat(): BufferGeometry {
    const turned = (p: number[][]) => new LatheGeometry(p.map(([r, y]) => new Vector2(r, y)), 32);
    const brim = turned([[0.27, 0.085], [0.42, 0.075], [0.55, 0.045], [0.63, 0.0], [0.64, 0.012], [0.555, 0.066], [0.42, 0.1], [0.27, 0.115]]);
    // (it waves a little, as straw does)
    const p = brim.attributes.position!;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, p.getY(i) + 0.022 * Math.max(0, r - 0.3) / 0.34 * Math.sin(3 * Math.atan2(x, z) + 0.6)); }
    brim.computeVertexNormals();
    return joined([
        painted(turned([[0.285, 0.09], [0.28, 0.2], [0.262, 0.33], [0.22, 0.39], [0.1, 0.415], [0.0001, 0.405]]), STRAW),
        painted(turned([[0.292, 0.1], [0.291, 0.165], [0.28, 0.168]]), BAND),
        painted(brim, STRAW),
        painted(turned([[0.45, 0.095], [0.475, 0.092], [0.5, 0.082]]), '#d9b362'),
    ]);
}

/** The glass stands in the hand: its foot under it, its rim over. */
const R = 0.085, H = 0.25, FOOT = -0.1;
function shapes() {
    hatShape ??= hat();
    full ??= joined([
        painted(new CylinderGeometry(R * 0.92, R * 0.76, H * 0.8, 16).translate(0, FOOT + 0.012 + H * 0.4, 0), SODA),
        painted(rod(new Vector3(-0.02, FOOT + 0.03, 0.01), new Vector3(0.055, FOOT + H + 0.11, -0.02), 0.0075, 6), '#ffffff'),
    ]);
    // cubes heaped over the rim, and against the glass all the way down
    cubes ??= joined([
        [0.026, 0.79, 0.018, 0.4], [-0.03, 0.8, -0.014, 1.1], [0.004, 0.84, -0.036, 0.2], [-0.012, 0.86, 0.034, 0.7], [0.002, 0.99, 0, 0.5], [0.034, 0.93, -0.012, 1.3],
        [0.044, 0.55, 0.03, 0.3], [-0.05, 0.5, 0.012, 1.0], [0.008, 0.6, -0.052, 0.1], [-0.02, 0.32, 0.046, 0.6], [0.045, 0.27, -0.016, 1.2], [-0.034, 0.62, 0.04, 0.9], [-0.036, 0.24, -0.034, 0.5],
    ].map(([x, y, z, a]) => placed(new BoxGeometry(0.046, 0.043, 0.046), [x! * 1.02, FOOT + H * y!, z! * 1.02], [1, 1, 1], [a! * 0.7, a! * 2, a! * 0.5]).deleteAttribute('uv')));
    wall ??= new CylinderGeometry(R, R * 0.84, H, 18, 1, true).translate(0, FOOT + H / 2, 0);
}

export class SunGear {
    private readonly hat: Mesh;
    private readonly glass = new Group();
    constructor(bones: Bone[], d: FigureDims) {
        shapes();
        this.hat = new Mesh(hatShape!, figureMaterial);
        this.hat.scale.set(d.k, d.k, d.k * 0.96);
        // its brim over the brows, a little back on the head
        this.hat.position.set(0, d.top - d.R - d.hip + 0.035 * d.k, 0.012 * d.k);
        this.hat.rotation.x = 0.09;
        this.hat.castShadow = true;
        bones[FB.body]!.add(this.hat);
        const soda = new Mesh(full!, figureMaterial), ice = new Mesh(cubes!, icy), rim = new Mesh(wall!, glassy);
        soda.castShadow = true;
        ice.renderOrder = 3; rim.renderOrder = 4;
        this.glass.add(soda, ice, rim);
        this.glass.position.set(0, 0.02 * d.k, -0.075 * d.k);
        this.glass.scale.setScalar(d.k);
        bones[FB.handR]!.add(this.glass);
    }
    /** `hand`: the glass is in it. */
    show(hat: boolean, hand: boolean) { this.hat.visible = hat; this.glass.visible = hand; }
    dispose() { this.hat.removeFromParent(); this.glass.removeFromParent(); }
}
