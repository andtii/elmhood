// What makes the discs easy to find on the course: a beam of light up to the sky from every disc
// lying on the course, in its player's colour, with whose disc it is over it, and a soft trail
// behind a disc in the air. Few draw calls: a beam is two open cylinders, a name one sprite, the
// trail one ribbon turned to the camera (a few dozen vertices updated a frame while a disc flies).
import {
    AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage,
    Group, Mesh, MeshBasicMaterial, NormalBlending, SRGBColorSpace, Sprite, SpriteMaterial, Vector3, type Camera,
} from 'three';
import { environment } from '../sky/environment.ts';

/** How high a beam reaches (m) and how wide its core and its glow are. */
const BEAM_H = 70, CORE_R = 0.09, GLOW_R = 0.45;
/** It is for finding the disc: gone this near the camera (m), whole from FULL. */
const GONE = 7, FULL = 16;
/** The name over a disc, this far up (m), and its size on screen (a fraction of the view's height). */
const TAG_Y = 2.4, TAG_SIZE = 0.045;
/** The trail: this many points, one a frame, and its width (m). */
const TRAIL = 36, TRAIL_W = 0.07, RUN_OUT = 3;

/** A cylinder from the ground up, fading from `a0` at its foot to nothing at its top. */
function beamGeometry(r: number, a0: number) {
    const g = new CylinderGeometry(r, r * 0.6, BEAM_H, 10, 6, true);
    g.translate(0, BEAM_H / 2, 0);
    const pos = g.getAttribute('position'), n = pos.count, col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
        const t = pos.getY(i) / BEAM_H;
        col.set([1, 1, 1, a0 * Math.pow(1 - t, 1.6)], i * 4);
    }
    g.setAttribute('color', new BufferAttribute(col, 4));
    return g;
}

/** A name in a rounded pill of its colour. */
function tagTexture(text: string, colour: string) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
        g.font = '700 30px system-ui, sans-serif';
        const w = Math.min(g.measureText(text).width + 44, 256);
        g.fillStyle = 'rgba(15,20,25,0.72)';
        g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 48, 24); g.fill();
        g.fillStyle = colour;
        g.beginPath(); g.arc((256 - w) / 2 + 22, 32, 8, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, 128 + 9, 33, 200);
    }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
}

type Beam = { root: Group; core: MeshBasicMaterial; glow: MeshBasicMaterial; tag: Sprite; key: string };

export type Lying = { x: number; y: number; z: number; colour: string; name: string };

export class Beams {
    readonly root = new Group();
    private coreGeo = beamGeometry(CORE_R, 0.9);
    private glowGeo = beamGeometry(GLOW_R, 0.32);
    private beams: Beam[] = [];
    // the trail
    private pts: Vector3[] = [];
    private trailGeo = new BufferGeometry();
    private trailPos = new Float32Array(TRAIL * 2 * 3);
    private trailCol = new Float32Array(TRAIL * 2 * 4);
    private trailMat = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false });
    private trail: Mesh;
    private colour = new Color();

    constructor() {
        this.root.name = 'discgolf-beams';
        const pos = new BufferAttribute(this.trailPos, 3).setUsage(DynamicDrawUsage);
        const col = new BufferAttribute(this.trailCol, 4).setUsage(DynamicDrawUsage);
        this.trailGeo.setAttribute('position', pos);
        this.trailGeo.setAttribute('color', col);
        const idx: number[] = [];
        for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        this.trailGeo.setIndex(idx);
        this.trail = new Mesh(this.trailGeo, this.trailMat);
        this.trail.frustumCulled = false;
        this.trail.visible = false;
        this.trail.renderOrder = 7;
        this.root.add(this.trail);
    }

    private beam(i: number): Beam {
        while (this.beams.length <= i) {
            const root = new Group();
            const mk = (geo: BufferGeometry) => {
                const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false });
                const mesh = new Mesh(geo, m);
                mesh.renderOrder = 6;
                root.add(mesh);
                return m;
            };
            const core = mk(this.coreGeo), glow = mk(this.glowGeo);
            const tag = new Sprite(new SpriteMaterial({ depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false }));
            tag.scale.set(TAG_SIZE * 4, TAG_SIZE, 1);
            tag.position.y = TAG_Y;
            tag.renderOrder = 9;
            root.add(tag);
            this.root.add(root);
            this.beams.push({ root, core, glow, tag, key: '' });
        }
        return this.beams[i]!;
    }

    /** The discs lying on the course now, seen from `camera`. */
    setLying(list: readonly Lying[], camera: Camera | undefined) {
        // brighter and added to the light at night, plain colour by day (added light vanishes in a bright sky)
        const night = 1 - environment.daylight;
        list.forEach((d, i) => {
            const b = this.beam(i);
            b.root.visible = true;
            b.root.position.set(d.x, d.y, d.z);
            const key = `${d.name}|${d.colour}`;
            if (key !== b.key) {
                b.key = key;
                b.core.color.set(d.colour);
                b.glow.color.set(d.colour);
                b.tag.material.map?.dispose();
                b.tag.material.map = d.name ? tagTexture(d.name, d.colour) : null;
                b.tag.material.needsUpdate = true;
                b.tag.visible = !!d.name;
            }
            const blend = night > 0.5 ? AdditiveBlending : NormalBlending;
            for (const m of [b.core, b.glow]) if (m.blending !== blend) { m.blending = blend; m.needsUpdate = true; }
            const far = camera ? Math.hypot(d.x - camera.position.x, d.z - camera.position.z) : FULL;
            const k = Math.max(0, Math.min(1, (far - GONE) / (FULL - GONE)));
            b.core.opacity = (0.75 + 0.25 * night) * k;
            b.glow.opacity = (0.6 + 0.4 * night) * k;
        });
        for (let i = list.length; i < this.beams.length; i++) this.beams[i]!.root.visible = false;
    }

    /** The disc in the air (null when none, or among the chains: what is left of the ribbon runs
     *  out): one point a frame, the ribbon turned to the camera; at night wider and added to the
     *  light, so it shows in the dark. */
    setFlying(at: { x: number; y: number; z: number; colour: string } | null, camera: Camera | undefined) {
        if (at) {
            const p = this.pts.length >= TRAIL ? this.pts.shift()! : new Vector3();
            p.set(at.x, at.y, at.z);
            this.pts.push(p);
            this.colour.set(at.colour);
        } else this.pts.splice(0, RUN_OUT);
        if (this.pts.length < 2 || !camera) { this.trail.visible = false; return; }
        const night = 1 - environment.daylight, width = TRAIL_W * (1 + night), blend = night > 0.5 ? AdditiveBlending : NormalBlending;
        if (this.trailMat.blending !== blend) { this.trailMat.blending = blend; this.trailMat.needsUpdate = true; }
        const eye = camera.position, n = this.pts.length, dir = new Vector3(), side = new Vector3(), view = new Vector3();
        for (let i = 0; i < TRAIL; i++) {
            const k = Math.min(i, n - 1), q = this.pts[k]!, prev = this.pts[Math.max(0, k - 1)]!, next = this.pts[Math.min(n - 1, k + 1)]!;
            dir.subVectors(next, prev);
            view.subVectors(eye, q);
            side.crossVectors(dir, view).normalize().multiplyScalar(width * (0.3 + 0.7 * (k / (n - 1))));
            this.trailPos.set([q.x + side.x, q.y + side.y, q.z + side.z, q.x - side.x, q.y - side.y, q.z - side.z], i * 6);
            const a = i < n ? 0.85 * Math.pow(k / (n - 1), 1.5) : 0;
            this.trailCol.set([this.colour.r, this.colour.g, this.colour.b, a, this.colour.r, this.colour.g, this.colour.b, a], i * 8);
        }
        this.trailGeo.attributes.position!.needsUpdate = true;
        this.trailGeo.attributes.color!.needsUpdate = true;
        this.trail.visible = true;
    }

    dispose() {
        this.coreGeo.dispose(); this.glowGeo.dispose(); this.trailGeo.dispose(); this.trailMat.dispose();
        for (const b of this.beams) { b.core.dispose(); b.glow.dispose(); b.tag.material.map?.dispose(); b.tag.material.dispose(); }
    }
}
