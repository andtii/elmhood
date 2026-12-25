// The hundreds in the sky (sky.ts) drawn: those in view sorted by how far off they are into three meshes, one draw call each, and
// the flames of those that burn just now in a fourth. Nothing of it throws a shadow or is solid.
import { Color, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Sphere, type BufferGeometry, type Fog, type PerspectiveCamera } from 'three';
import { LITE, LITEST } from '../device.ts';
import { clothMaterial } from './cloth.ts';
import { flameHull, flameMaterial } from './flame.ts';
import { small } from './model.ts';
import { balloons, COLOURS, COUNT, newSky, skyAt } from './sky.ts';

/** In full nearer than this (m), with fewer sides from the second on; a flame is drawn this near (farther off the cloth's glow says it). */
const NEAR = LITE ? 160 : 240, MID = LITEST ? 420 : LITE ? 600 : 850, FLAMES = 1500;
/** The least of poor sight they shrink away over: the share of the way to where the haze closes. */
const FADE = 0.82;
const tints = COLOURS.map((c) => c.map((h) => new Color(h)));

/** `n` of `g` with what the shaders ask of each (cloth.ts, flame.ts). */
function many(g: BufferGeometry, n: number, painted: boolean) {
    const i = new InstancedBufferGeometry(), put = (name: string, size: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); i.setAttribute(name, a); return a; };
    i.index = g.index;
    for (const [k, a] of Object.entries(g.attributes)) i.setAttribute(k, a);
    i.instanceCount = 0;
    return { g: i, at: put('iAt', 4), how: put('iHow', 3), a: painted ? put('iA', 4) : null, b: painted ? put('iB', 3) : null, c: painted ? put('iC', 3) : null, n: 0 };
}
type Many = ReturnType<typeof many>;

export class Others {
    readonly root = new Group();
    readonly sky = newSky();
    /** how many are drawn: near, farther, far, flames */
    drawn = [0, 0, 0, 0];
    private readonly tiers: Many[];
    private readonly flames: Many;
    private readonly cloth = clothMaterial(true);
    private readonly fire = flameMaterial(true);
    private readonly view = new Frustum();
    private readonly m = new Matrix4();
    private readonly ball = new Sphere();

    constructor() {
        this.tiers = ([0, 1, 2] as const).map((k) => many(small(k), k === 0 ? 40 : COUNT, true));
        this.flames = many(flameHull(6), COUNT, false);
        for (const t of [...this.tiers, this.flames]) {
            const o = new Mesh(t.g, t === this.flames ? this.fire : this.cloth);
            // (each is looked at below, by itself)
            o.frustumCulled = false;
            o.name = t === this.flames ? 'balloons-flames' : 'balloons';
            this.root.add(o);
        }
    }

    /** Puts them where they are at the server's time `ms`, as `camera` sees them; `share`: how many the weather lets be there. */
    set(ms: number, share: number, camera: PerspectiveCamera, fog: Fog | null) {
        const { at } = skyAt(ms, share, this.sky), list = balloons(), eye = camera.matrixWorld.elements, ex = eye[12]!, ey = eye[13]!, ez = eye[14]!;
        this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        for (const t of this.tiers) t.n = 0;
        this.flames.n = 0;
        const reach = Math.min(fog ? fog.far : Infinity, camera.far * 0.97);
        for (let i = 0; i < COUNT; i++) {
            const k = i * 6, x = at[k]!, y = at[k + 1]!, z = at[k + 2]!, d = Math.hypot(x - ex, y - ey, z - ez), size = at[k + 3]! * Math.min(1, Math.max(0, (reach - d) / (reach * (1 - FADE))));
            if (size < 0.01) continue;
            this.ball.center.set(x, y + 12 * size, z); this.ball.radius = 14 * size;
            if (!this.view.intersectsSphere(this.ball)) continue;
            const b = list[i]!, yaw = at[k + 4]!, fire = at[k + 5]!, tint = tints[b.colours]!, near = this.tiers[0]!;
            const put = (t: Many) => { const n = t.n++; t.at.setXYZW(n, x, y, z, size); t.how.setXYZ(n, Math.cos(yaw), Math.sin(yaw), fire); return n; };
            const t = d < NEAR && near.n < near.at.count ? near : this.tiers[d < MID ? 1 : 2]!, n = put(t);
            t.a!.setXYZW(n, tint[0]!.r, tint[0]!.g, tint[0]!.b, b.pattern); t.b!.setXYZ(n, tint[1]!.r, tint[1]!.g, tint[1]!.b); t.c!.setXYZ(n, tint[2]!.r, tint[2]!.g, tint[2]!.b);
            if (fire > 0.02 && d < FLAMES) put(this.flames);
        }
        for (const [j, t] of [...this.tiers, this.flames].entries()) {
            this.drawn[j] = t.g.instanceCount = t.n;
            this.root.children[j]!.visible = t.n > 0;
            for (const a of [t.at, t.how, t.a, t.b, t.c]) if (a && t.n) { a.clearUpdateRanges(); a.addUpdateRange(0, t.n * a.itemSize); a.needsUpdate = true; }
        }
    }

    dispose() { for (const t of [...this.tiers, this.flames]) t.g.dispose(); this.cloth.dispose(); this.fire.dispose(); }
}
