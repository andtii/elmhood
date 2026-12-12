// Where to aim and where to go, drawn in the town: the basket I play at glows through the trees with a
// ring round its foot; the place I throw from next (the hole's tee, or my own disc) has a ring and
// arrows on the ground that run towards it from my feet. A sign on the screen (`GolfSign` in
// GolfHud.tsx) says what it is and how far; out of sight it stands at the side to turn to. All of it
// is about my own hole and my own disc, whoever's turn it is.
import {
    AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, NormalBlending,
    RingGeometry, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera,
} from 'three';
import { signal } from 'sigx';
import { environment } from '../sky/environment.ts';
import { heightAt } from '../world/terrain.ts';
import { bearing, signSpot } from './rules.ts';

export const BASKET_COLOUR = '#f2c14e', TEE_COLOUR = '#8fd3f4';

/** What the sign says ('' : no sign), and where it is put (its element, set by GolfSign). */
export const sign = signal({ kind: '' as '' | 'basket' | 'tee' | 'disc', text: '', dist: 0, colour: '', edge: '' as '' | 'left' | 'right', below: false });
export const signEl = { el: null as HTMLElement | null };

/** Arrows on the ground: how many, how far apart (m), the first this far ahead of me. */
const ARROWS = 4, APART = 1.5, FIRST = 2.2;
/** The glow: its size (m) near by, and at least this share of the distance, so it shows from the tee. */
const GLOW = 1.7, GLOW_FAR = 0.085;
/** The ring grows out to this many times its size and fades, once in PULSE seconds. */
const PULSE = 2, PULSE_OUT = 1.2;
/** The screen's edges the sign keeps clear of (px): the top row, the buttons. */
const ROOM = { top: 78, right: 10, bottom: 150, left: 10 };

function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    }
    return new CanvasTexture(c);
}

/** An arrow head lying on the ground, its tip towards −z. */
function arrowShape() {
    const w = 0.5, t = 0.34, l = 0.55;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([
        -w, 0, 0, 0, 0, -l, 0, 0, -l + t * 1.5, -w, 0, 0, 0, 0, -l + t * 1.5, -w, 0, t * 1.5,
        w, 0, 0, 0, 0, -l + t * 1.5, 0, 0, -l, w, 0, 0, w, 0, t * 1.5, 0, 0, -l + t * 1.5,
    ]), 3));
    return g;
}

export type Place = { x: number; y: number; z: number };
export type Guide = {
    /** the basket I play at (null: none), and whether its sign shows (I am about to throw at it) */
    basket: Place | null; aiming: boolean; putt: boolean;
    /** where I throw from next, when I am not there */
    to: (Place & { kind: 'tee' | 'disc'; text: string; colour: string }) | null;
    me: Place; yaw: number;
};

export class GuideMarks {
    readonly root = new Group();
    private tex = glowTexture();
    private glow = new Sprite(new SpriteMaterial({ map: this.tex, color: BASKET_COLOUR, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    private ringGeo = new RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
    private arrowGeo = arrowShape();
    private rings: Mesh[] = [];
    private arrows: Mesh[] = [];
    private v = new Vector3();
    private up = new Vector3(0, 1, 0);
    private colour = new Color();

    constructor() {
        this.root.name = 'discgolf-guide';
        const flat = (geo: BufferGeometry) => {
            const m = new Mesh(geo, new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide }));
            m.renderOrder = 5;
            this.root.add(m);
            return m;
        };
        // the basket's ring and its pulse, then the tee's or the disc's
        for (let i = 0; i < 4; i++) this.rings.push(flat(this.ringGeo));
        for (let i = 0; i < ARROWS; i++) this.arrows.push(flat(this.arrowGeo));
        this.glow.renderOrder = 5;
        this.root.add(this.glow);
    }

    /** Lays a flat mesh on the ground at (x, z), turned by `yaw`. */
    private lay(m: Mesh, x: number, z: number, y: number, yaw: number, size: number) {
        const at = (dx: number, dz: number) => heightAt(x + dx, z + dz) ?? y;
        const g = at(0, 0);
        this.v.set(at(-1, 0) - at(1, 0), 2, at(0, -1) - at(0, 1)).normalize();
        m.position.set(x, g + 0.07, z);
        m.quaternion.setFromUnitVectors(this.up, this.v);
        if (yaw) m.rotateY(yaw);
        m.scale.setScalar(size);
        m.visible = true;
    }

    private ring(i: number, p: Place, size: number, colour: string, now: number) {
        const still = this.rings[i]!, pulse = this.rings[i + 1]!, k = (now / 1000 / PULSE) % 1;
        this.lay(still, p.x, p.z, p.y, 0, size);
        this.lay(pulse, p.x, p.z, p.y, 0, size * (1 + PULSE_OUT * k));
        for (const [m, o] of [[still, 0.95], [pulse, 0.9 * (1 - k)]] as const) {
            const mat = m.material as MeshBasicMaterial;
            mat.color.set(colour); mat.opacity = o;
        }
    }

    /** Once a frame; null: no round. */
    update(g: Guide | null, cam: PerspectiveCamera | undefined) {
        this.root.visible = !!g;
        if (!g || !cam) { say('', '', 0, ''); return; }
        const now = performance.now(), night = 1 - environment.daylight;
        for (const m of this.rings) m.visible = false;
        for (const m of this.arrows) m.visible = false;
        this.glow.visible = !!g.basket;
        if (g.basket) {
            const b = g.basket, d = Math.hypot(b.x - cam.position.x, b.y + 1.4 - cam.position.y, b.z - cam.position.z);
            const mat = this.glow.material as SpriteMaterial, blend = night > 0.5 ? AdditiveBlending : NormalBlending;
            if (mat.blending !== blend) { mat.blending = blend; mat.needsUpdate = true; }
            this.glow.position.set(b.x, b.y + 1.35, b.z);
            this.glow.scale.setScalar(Math.max(GLOW, d * GLOW_FAR));
            // close up it makes way for the basket itself
            mat.opacity = 0.75 * Math.max(0, Math.min(1, (d - 3) / 9));
            this.ring(0, b, 0.75 + Math.min(0.9, d * 0.012), BASKET_COLOUR, now);
        }
        const t = g.to;
        if (t) {
            this.ring(2, t, t.kind === 'tee' ? 1.1 : 0.5, t.colour, now);
            const dx = t.x - g.me.x, dz = t.z - g.me.z, far = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz);
            for (let i = 0; i < ARROWS; i++) {
                const s = FIRST + i * APART;
                if (s > far - 1) break;
                const m = this.arrows[i]!, mat = m.material as MeshBasicMaterial;
                this.lay(m, g.me.x + (dx / far) * s, g.me.z + (dz / far) * s, g.me.y, yaw, 1);
                // a light runs along them
                const k = (now / 1200 - i / 6 + 10) % 1;
                mat.color.copy(this.colour.set(t.colour));
                mat.opacity = 0.35 + 0.65 * Math.abs(1 - 2 * k);
            }
        }
        // the sign: over where I am to go, or at the basket while I aim
        const p = t ?? (g.aiming ? g.basket : null);
        if (!p) { say('', '', 0, ''); return; }
        const dist = Math.hypot(p.x - g.me.x, p.z - g.me.z), below = !t && !g.putt;
        say(t ? t.kind : 'basket', t?.text ?? '', dist, t?.colour ?? BASKET_COLOUR);
        this.v.set(p.x, p.y + (t ? (t.kind === 'tee' ? 1.9 : 0.9) : g.putt ? 1.85 : 0), p.z);
        const behind = this.v.clone().applyMatrix4(cam.matrixWorldInverse).z > -0.1;
        this.v.project(cam);
        const w = innerWidth, h = innerHeight, low = h < 500 ? { ...ROOM, bottom: 90 } : ROOM;
        const s = signSpot(this.v.x, this.v.y, behind, bearing(g.me.x, g.me.z, g.yaw, p.x, p.z), w, h, (signEl.el?.offsetWidth ?? 100) / 2, low);
        if (sign.edge !== s.edge) sign.edge = s.edge;
        if (sign.below !== below) sign.below = below;
        const el = signEl.el;
        if (el) el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, ${s.edge ? '-50%' : below ? '8px' : '-100%'})`;
    }

    dispose() {
        this.ringGeo.dispose(); this.arrowGeo.dispose(); this.tex.dispose();
        (this.glow.material as SpriteMaterial).dispose();
        for (const m of [...this.rings, ...this.arrows]) (m.material as MeshBasicMaterial).dispose();
        say('', '', 0, '');
    }
}

function say(kind: typeof sign.kind, text: string, dist: number, colour: string) {
    const d = Math.round(dist);
    if (sign.kind !== kind) sign.kind = kind;
    if (sign.text !== text) sign.text = text;
    if (sign.dist !== d) sign.dist = d;
    if (sign.colour !== colour) sign.colour = colour;
}
