// What a boule court looks like (section 62): raked pale gravel inside a low frame of tarred
// boards, a white throwing ring near the near end, and its balls: steel boules with a coloured ring
// on the gravel under each (the side's colour), and the bright yellow jack. In the court's own frame:
// x across, y up from the gravel, z along the court (the throwing end at -z), as the simulation's
// (x, y) and pool's tables (pool/frame.ts).
import { CanvasTexture, Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, RingGeometry, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial, type BufferGeometry } from 'three';
import { MeshBuilder, openBox } from '@elmhood/town-kit';
import { BOULE_KANT, BOULE_R, JACK_R } from '@elmhood/protocol';
import { SIDE_COLOUR } from './rules.ts';

const BOARD = 0.07;      // the boards' thickness
const SKIRT = 0.6;       // how far the frame goes down into the ground (uneven terrain)

/** The frame and a bed under the gravel (vertex colours), its solid in the court frame, and the
 *  gravel as a mesh of its own with a small speckled texture. `len`, `hw` the inner size. */
export function buildCourt(len: number, hw: number): { geo: BufferGeometry; gravel: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } } {
    const m = new MeshBuilder(), s = new MeshBuilder();
    const wood = new Color('#5a3c24'), top = new Color('#7a5434'), bed = new Color('#9c8a66');
    const hl = len / 2, x1 = hw + BOARD, z1 = hl + BOARD;
    // the boards: the long sides, the two ends; a lighter top edge
    for (const [a0, a1, b0, b1] of [[-x1, -hw, -z1, z1], [hw, x1, -z1, z1], [-hw, hw, hl, z1], [-hw, hw, -z1, -hl]] as const) {
        openBox(m, a0, a1, -SKIRT, BOULE_KANT - 0.01, b0, b1, wood);
        openBox(m, a0, a1, BOULE_KANT - 0.01, BOULE_KANT, b0, b1, top);
        openBox(s, a0, a1, -SKIRT, BOULE_KANT, b0, b1, wood);
    }
    // under the gravel: what shows if the ground dips inside the frame
    openBox(m, -hw, hw, -SKIRT, -0.004, -hl, hl, bed);
    const solid = s.trimesh();
    s.geometry().dispose();
    // the gravel: pale, speckled, a few rake lines across
    const N = 256, cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#d6c39b'; g.fillRect(0, 0, N, N);
    let r = 4711;
    const rnd = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < 9000; i++) {
        const x = rnd() * N, y = rnd() * N, k = rnd();
        g.fillStyle = k < 0.45 ? '#b9a47c' : k < 0.75 ? '#e8d9b6' : k < 0.93 ? '#a08a62' : '#f4ecd8';
        g.fillRect(x, y, 1 + (k > 0.9 ? 1 : 0), 1);
    }
    g.strokeStyle = '#c2ad84'; g.globalAlpha = 0.35;
    for (let y = 8; y < N; y += 32) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin(x * 0.07 + y) * 1.5); g.stroke(); }
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(2 * hw, len);   // a metre a tile
    const pg = new PlaneGeometry(2 * hw, len);
    pg.rotateX(-Math.PI / 2);
    const gravel = new Mesh(pg, new MeshStandardMaterial({ map: tex, roughness: 0.97 }));
    gravel.receiveShadow = true;
    return { geo: m.geometry(), gravel, solid };
}

/** The white throwing ring (50 cm across) at `y` along the court. */
export function circleMesh(y: number): Mesh {
    const g = new RingGeometry(0.235, 0.255, 40);
    g.rotateX(-Math.PI / 2);
    const mesh = new Mesh(g, new MeshBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: 0.9, depthWrite: false }));
    mesh.position.set(0, 0.004, y);
    mesh.renderOrder = 1;
    return mesh;
}

const MAX = 16;
const steel = new Color('#c4c8cf');

/** The balls: boules (steel, a hint of the side's colour) and the jack, and a coloured ring on the
 *  gravel under each boule, all in three instanced meshes. Put them between `begin` and `end`. */
export class Balls {
    readonly boules: InstancedMesh;
    readonly jack: Mesh;
    readonly rings: InstancedMesh;
    private n = 0;
    private r = 0;
    private m = new Matrix4();
    private c = new Color();
    constructor() {
        const bg = new SphereGeometry(BOULE_R, 20, 14);
        this.boules = new InstancedMesh(bg, new MeshStandardMaterial({ color: '#ffffff', metalness: 0.85, roughness: 0.28 }), MAX);
        this.boules.instanceMatrix.setUsage(DynamicDrawUsage);
        this.boules.castShadow = true;
        this.boules.frustumCulled = false;
        this.jack = new Mesh(new SphereGeometry(JACK_R, 14, 10), new MeshStandardMaterial({ color: '#ffd21f', emissive: '#6b4c00', roughness: 0.45 }));
        this.jack.castShadow = true;
        const rg = new RingGeometry(BOULE_R * 1.25, BOULE_R * 1.7, 24);
        rg.rotateX(-Math.PI / 2);
        this.rings = new InstancedMesh(rg, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }), MAX);
        this.rings.instanceMatrix.setUsage(DynamicDrawUsage);
        this.rings.frustumCulled = false;
        this.rings.renderOrder = 1;
    }
    begin() { this.n = 0; this.r = 0; this.jack.visible = false; }
    /** A ball at (x, y) on the court, `h` over the gravel; kind 1 the jack. */
    put(kind: number, side: number, x: number, y: number, h: number) {
        if (kind === 1) { this.jack.visible = true; this.jack.position.set(x, JACK_R + h, y); return; }
        if (this.n >= MAX) return;
        this.m.makeRotationX((h > 0 ? -y : y) / BOULE_R).setPosition(x, BOULE_R + h, y);
        this.boules.setMatrixAt(this.n, this.m);
        this.c.set(SIDE_COLOUR[side] ?? '#ffffff').lerp(steel, 0.72);
        this.boules.setColorAt(this.n, this.c);
        this.n++;
        if (h < 0.05 && this.r < MAX) {
            this.m.makeTranslation(x, 0.006, y);
            this.rings.setMatrixAt(this.r, this.m);
            this.rings.setColorAt(this.r, this.c.set(SIDE_COLOUR[side] ?? '#ffffff'));
            this.r++;
        }
    }
    end() {
        this.boules.count = this.n; this.rings.count = this.r;
        this.boules.instanceMatrix.needsUpdate = true; this.rings.instanceMatrix.needsUpdate = true;
        if (this.boules.instanceColor) this.boules.instanceColor.needsUpdate = true;
        if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    }
    dispose() {
        for (const x of [this.boules, this.rings]) { x.geometry.dispose(); (x.material as MeshStandardMaterial).dispose(); x.dispose(); }
        this.jack.geometry.dispose(); (this.jack.material as MeshStandardMaterial).dispose();
    }
}

/** The aim: dots along the flight (white) and the roll (paler), a ring where it lands and one where
 *  it stops (the side's colour). Points in the court frame [x, y, h]. */
export class AimArc {
    readonly dots: InstancedMesh;
    readonly land: Mesh;
    readonly stop: Mesh;
    private m = new Matrix4();
    private c = new Color();
    constructor() {
        this.dots = new InstancedMesh(new SphereGeometry(0.03, 8, 6), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }), 200);
        this.dots.instanceMatrix.setUsage(DynamicDrawUsage);
        this.dots.frustumCulled = false;
        this.dots.renderOrder = 2;
        const ring = (a: number, b: number, colour: string) => {
            const g = new RingGeometry(a, b, 36);
            g.rotateX(-Math.PI / 2);
            const mesh = new Mesh(g, new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.95, depthWrite: false }));
            mesh.renderOrder = 2;
            return mesh;
        };
        this.land = ring(0.15, 0.2, '#ffffff');
        this.stop = ring(0.07, 0.11, '#ffffff');
        this.hide();
    }
    /** `flight` up to where it lands, `roll` from there to where it stops. */
    set(flight: number[][], roll: number[][], colour: string) {
        let n = 0;
        const put = (p: number[], k: number) => {
            if (n >= 200) return;
            this.m.makeScale(k, k, k).setPosition(p[0]!, (p[2] ?? 0) + 0.02, p[1]!);
            this.dots.setMatrixAt(n, this.m);
            this.dots.setColorAt(n, this.c.set(k < 1 ? colour : '#ffffff'));
            n++;
        };
        for (const p of flight) put(p, 1);
        for (const p of roll) put(p, 0.6);
        this.dots.count = n;
        this.dots.instanceMatrix.needsUpdate = true;
        if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
        const l = flight[flight.length - 1], s = roll[roll.length - 1] ?? l;
        this.land.visible = !!l; this.stop.visible = !!s;
        if (l) this.land.position.set(l[0]!, 0.008, l[1]!);
        if (s) { this.stop.position.set(s[0]!, 0.009, s[1]!); (this.stop.material as MeshBasicMaterial).color.set(colour); }
    }
    hide() { this.dots.count = 0; this.land.visible = false; this.stop.visible = false; }
    dispose() {
        this.dots.geometry.dispose(); (this.dots.material as MeshBasicMaterial).dispose(); this.dots.dispose();
        for (const x of [this.land, this.stop]) { x.geometry.dispose(); (x.material as MeshBasicMaterial).dispose(); }
    }
}

/** A measuring line on the gravel from the jack to a boule, and its label ("12 cm") over the middle. */
export class Measure {
    readonly line: Mesh;
    readonly label: Sprite;
    private cv = document.createElement('canvas');
    private tex: CanvasTexture;
    private text = '';
    constructor() {
        const g = new PlaneGeometry(1, 1);
        g.rotateX(-Math.PI / 2);
        this.line = new Mesh(g, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
        this.line.renderOrder = 2;
        this.cv.width = 160; this.cv.height = 64;
        this.tex = new CanvasTexture(this.cv);
        this.tex.colorSpace = SRGBColorSpace;
        this.label = new Sprite(new SpriteMaterial({ map: this.tex, depthTest: false, transparent: true }));
        this.label.renderOrder = 3;
        this.label.scale.set(0.6, 0.24, 1);
        this.hide();
    }
    set(jx: number, jy: number, bx: number, by: number, text: string, colour: string, first: boolean) {
        const dx = bx - jx, dy = by - jy, d = Math.hypot(dx, dy);
        this.line.visible = this.label.visible = true;
        this.line.position.set((jx + bx) / 2, 0.01, (jy + by) / 2);
        this.line.rotation.y = Math.atan2(dx, dy);
        this.line.scale.set(first ? 0.012 : 0.008, 1, Math.max(0.01, d));
        (this.line.material as MeshBasicMaterial).color.set(colour);
        this.label.position.set((jx + bx) / 2, 0.22, (jy + by) / 2);
        const key = `${text}|${colour}|${first}`;
        if (key === this.text) return;
        this.text = key;
        const g = this.cv.getContext('2d')!;
        g.clearRect(0, 0, 160, 64);
        g.fillStyle = first ? colour : '#1d2742e6';
        g.beginPath(); g.roundRect(6, 8, 148, 48, 24); g.fill();
        g.strokeStyle = first ? '#1d2742' : colour; g.lineWidth = 4; g.stroke();
        g.fillStyle = first ? '#1d2742' : '#F6EFE4';
        g.font = '700 30px Fredoka, Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, 80, 33);
        this.tex.needsUpdate = true;
    }
    hide() { this.line.visible = false; this.label.visible = false; }
    dispose() { this.line.geometry.dispose(); (this.line.material as MeshBasicMaterial).dispose(); this.tex.dispose(); (this.label.material as SpriteMaterial).dispose(); }
}
