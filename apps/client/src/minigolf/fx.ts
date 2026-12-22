// What flies about on a bangolf hole: sparks, puffs, drops, crumbs, and the bulbs that light its edges. All of
// it is points in one draw call each (Specks, Bulbs), so a hole can have as much of it as it likes.
import * as T from 'three';

type V = readonly [number, number, number];
const VERT = `
attribute vec4 tint; attribute vec2 look; varying vec4 vTint; varying float vHard; uniform float uScale;
void main() { vTint = tint; vHard = look.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = max(1.5, uScale * look.x / -p.z); }`;
// hard 1: a small ball lit from above; 0: a soft cloud; 2: a bulb, a white-hot middle in a halo of its colour (added to what is behind)
const FRAG = `
varying vec4 vTint; varying float vHard;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard;
  vec3 c = vTint.rgb; float a = vTint.a, solid = 1.0;
  if (vHard > 1.5) { float core = smoothstep(0.34, 0.2, d); a *= core + 0.55 * (1.0 - d) * (1.0 - d); c = mix(c, vec3(1.0), core * 0.55); solid = core * 0.8; }
  else if (vHard > 0.5) { a *= smoothstep(1.0, 0.85, d); c *= 0.75 + 0.35 * -q.y; }
  else a *= (1.0 - d) * (1.0 - d);
  gl_FragColor = vec4(c * a, a * solid);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Points of any size and colour, some lit up, some thick (colour already times its alpha, so both can be in one draw). */
class Cloud {
    readonly geo = new T.BufferGeometry();
    readonly mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uScale: { value: 800 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, toneMapped: true });
    readonly object = new T.Points(this.geo, this.mat);
    readonly pos: Float32Array; readonly tint: Float32Array; readonly look: Float32Array;
    constructor(readonly most: number) {
        this.pos = new Float32Array(most * 3); this.tint = new Float32Array(most * 4); this.look = new Float32Array(most * 2);
        for (const [n, a, k] of [['position', this.pos, 3], ['tint', this.tint, 4], ['look', this.look, 2]] as const) this.geo.setAttribute(n, new T.BufferAttribute(a, k).setUsage(T.DynamicDrawUsage));
        this.object.frustumCulled = false;
        this.object.renderOrder = 5;
        this.object.onBeforeRender = (gl, _s, cam) => { const h = gl.getDrawingBufferSize(size).y; this.mat.uniforms.uScale!.value = h * (cam as T.PerspectiveCamera).projectionMatrix.elements[5]! / 2; };
    }
    show(n: number) { this.geo.setDrawRange(0, n); this.object.visible = n > 0; for (const k of ['position', 'tint', 'look']) this.geo.getAttribute(k).needsUpdate = true; }
    dispose() { this.geo.dispose(); this.mat.dispose(); }
}
const size = new T.Vector2(), tone = new T.Color();

type Speck = { p: [number, number, number]; v: [number, number, number]; age: number; life: number; c: T.Color; size: number; grow: number; fall: number; hard: number; floor: number };
export type Burst = {
    /** how many, their colours (taken in turn), how big across (m), how fast (m/s), how long they last (s) */
    n?: number; colours?: string[]; size?: number; speed?: number; life?: number;
    /** which way: straight up when left out; `spread` 0 a jet .. 1 all round */
    way?: V; spread?: number;
};

/** The sparks, puffs and drops in the air. The numbers are drawn by chance: they decide nothing. */
export class Specks {
    private readonly all: Speck[] = [];
    private readonly cloud = new Cloud(420);
    readonly object = this.cloud.object;
    private add(at: V, b: Burst, d: { n: number; colours: string[]; size: number; speed: number; life: number; spread: number; grow: number; fall: number; hard: number }) {
        const n = b.n ?? d.n, colours = (b.colours ?? d.colours).map((c) => new T.Color(c)), spread = b.spread ?? d.spread, way = b.way ?? [0, 1, 0], sp = b.speed ?? d.speed, l = Math.hypot(...way) || 1;
        for (let i = 0; i < n; i++) {
            if (this.all.length >= this.cloud.most) this.all.shift();
            const a = Math.random() * 2 * Math.PI, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), r = sp * (0.45 + 0.55 * Math.random());
            const v = [s * Math.cos(a), u, s * Math.sin(a)].map((k, j) => (way[j]! / l * (1 - spread) + k * spread) * r) as [number, number, number];
            this.all.push({ p: [...at], v, age: 0, life: (b.life ?? d.life) * (0.6 + 0.4 * Math.random()), c: colours[i % colours.length]!, size: (b.size ?? d.size) * (0.7 + 0.6 * Math.random()), grow: d.grow, fall: d.fall, hard: d.hard, floor: at[1] - 0.6 });
        }
    }
    /** Bright, quick, falling. */
    sparks(at: V, b: Burst = {}) { this.add(at, b, { n: 26, colours: ['#ffd76a', '#ff9d3c', '#fff3c4'], size: 0.05, speed: 1.9, life: 0.7, spread: 0.7, grow: -0.6, fall: 4, hard: 2 }); }
    /** Smoke, steam, dust, a cloud of flour: soft, slowing, growing. */
    puff(at: V, b: Burst = {}) { this.add(at, b, { n: 12, colours: ['#f3efe6', '#ddd6c9'], size: 0.17, speed: 0.55, life: 1.1, spread: 0.55, grow: 1.5, fall: -0.15, hard: 0 }); }
    /** Water. */
    drops(at: V, b: Burst = {}) { this.add(at, b, { n: 34, colours: ['#bfe9ff', '#6fc3ee', '#ffffff'], size: 0.028, speed: 2.1, life: 0.9, spread: 0.4, grow: -0.3, fall: 9, hard: 1 }); }
    /** Bits of something solid: splinters, sugar, petals, snow. */
    crumbs(at: V, b: Burst = {}) { this.add(at, b, { n: 26, colours: ['#e0b070', '#c98f4c'], size: 0.03, speed: 1.7, life: 1.2, spread: 0.6, grow: -0.2, fall: 7, hard: 1 }); }
    step(dt: number) {
        const { pos, tint, look } = this.cloud;
        let n = 0;
        for (let i = this.all.length - 1; i >= 0; i--) if ((this.all[i]!.age += dt) >= this.all[i]!.life) this.all.splice(i, 1);
        for (const s of this.all) {
            const k = s.age / s.life, slow = s.hard ? 1 : Math.exp(-dt * 2.2);
            s.v[1] -= s.fall * dt;
            for (const j of [0, 1, 2] as const) { s.v[j] *= slow; s.p[j] += s.v[j] * dt; pos[n * 3 + j] = s.p[j]; }
            tint.set([s.c.r, s.c.g, s.c.b, s.hard ? Math.min(1, (1 - k) * 2.5) : 0.6 * (1 - k)], n * 4);
            look[n * 2] = s.size * (1 + s.grow * k); look[n * 2 + 1] = s.hard;
            n++;
        }
        this.cloud.show(n);
    }
    dispose() { this.cloud.dispose(); }
}

export type BulbStyle = {
    colours?: string[];
    /** how big across, the halo too (m) */
    size?: number;
    /** `on`: they shine; `run`: a light runs along them; `blink`: every other one; `off`: dark until told */
    how?: 'on' | 'run' | 'blink' | 'off';
    /** once round, or on and off (s) */
    period?: number;
};
/** A row of bulbs, and what one can do with it while the ball rolls. */
export type Row = { how: NonNullable<BulbStyle['how']>; period: number; bright: number };

/** All a hole's bulbs. */
export class Bulbs {
    private readonly rows: { at: V[]; c: T.Color[]; size: number; row: Row }[] = [];
    private cloud: Cloud | null = null;
    readonly object = new T.Group();
    add(at: V[], s: BulbStyle = {}): Row {
        const row: Row = { how: s.how ?? 'on', period: s.period ?? 1.6, bright: 1 };
        this.rows.push({ at, c: (s.colours ?? ['#ffcf7a']).map((c) => new T.Color(c)), size: s.size ?? 0.075, row });
        return row;
    }
    /** `calm`: nothing blinks. */
    step(t: number, calm: boolean) {
        const all = this.rows.reduce((n, r) => n + r.at.length, 0);
        if (!all) return;
        if (!this.cloud) { this.cloud = new Cloud(all); this.object.add(this.cloud.object); }
        const { pos, tint, look } = this.cloud;
        let n = 0;
        for (const r of this.rows) r.at.forEach((p, i) => {
            const { how, period, bright } = r.row, len = r.at.length;
            let k = how === 'off' ? 0.12 : 1;
            if (!calm && how === 'run') { const d = (((t / period) * len - i) % len + len) % len; k = 0.3 + 1.1 * Math.max(0, 1 - Math.min(d, len / Math.max(1, Math.round(len / 9)) ) / 5) + (d % 9 < 3 ? 0.35 : 0); }
            if (!calm && how === 'blink') k = (Math.floor(t / (period / 2)) + i) % 2 ? 0.25 : 1.2;
            tone.copy(r.c[i % r.c.length]!);
            pos.set(p, n * 3); tint.set([tone.r, tone.g, tone.b, Math.min(1.3, k * bright)], n * 4);
            look[n * 2] = r.size; look[n * 2 + 1] = 2;
            n++;
        });
        this.cloud.show(n);
    }
    dispose() { this.cloud?.dispose(); }
}
