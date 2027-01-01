// The factory on the screen: puts the parts together, draws the sun's shadows, follows the rider with the camera without
// going through walls, and keeps the pictures coming (fewer points when the machine is slow).
import { AdditiveBlending, BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, RedFormat, RGBFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedInt101111Type, UnsignedIntType, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer, DataTexture, type Camera, type Group } from 'three';
import { Pace } from '../../portalgame/pace.ts';
import { flat, makeGlow } from '../../portalgame/post.ts';
import { Level, WING, X, Z, floorOf, placeAt } from '../level.ts';
import { speedOf, type Event, type Input, type Rider } from '../sim.ts';
import { hang, paint } from './art.ts';
import { Build, type P } from './build.ts';
import { LIGHT, SUN, material, noise, shared } from './glsl.ts';
import { floorShade, makeHouse } from './house.ts';
import { Company } from './company.ts';
import { LooseView } from './loose.ts';
import { RiderView, Wardrobe } from './rider.ts';
import type { Furniture } from '../loose.ts';
import type { Mate } from '../live.ts';

export type Grade = 'high' | 'low';
const GRADES = { high: { points: 1920 * 1080, samples: 4, sun: 4096, me: 1024, levels: 5, dust: 900, even: 0, others: 24 }, low: { points: 1.5e6, samples: 0, sun: 2048, me: 512, levels: 3, dust: 350, even: 1, others: 12 } };
export type Shot = 'ride' | 'menu';
const UP = new Vector3(0, 1, 0), HALF = new Matrix4().makeTranslation(0.5, 0.5, 0.5).multiply(new Matrix4().makeScale(0.5, 0.5, 0.5));
const A = new Vector3(), C = new Vector3(), D = new Vector3();
const wrap = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

function depthMap(n: number) { const t = new DepthTexture(n, n, UnsignedIntType); t.compareFunction = LessEqualCompare; t.minFilter = t.magFilter = LinearFilter; return new WebGLRenderTarget(n, n, { depthTexture: t, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false }); }

/** The sun's beams behind the windows, as thin sheets of light along its way. */
function makeBeams(l: Level): Mesh<BufferGeometry, ShaderMaterial> {
    const p: number[] = [], u: number[] = [], ix: number[] = [], sheet = (a: P, b: P, long: number, k: number) => { const at = p.length / 3; for (const [q, v] of [[a, 0], [b, 1]] as const) for (const s of [0, 1]) { p.push(q[0] - SUN.x * long * s, q[1] - SUN.y * long * s, q[2] - SUN.z * long * s); u.push(v, s, k); } ix.push(at, at + 1, at + 3, at, at + 3, at + 2); };
    for (const w of l.panes) if (w.out === 2) { const long = (w.h / 2 + 3.9) / SUN.y * 0.8; for (const o of [-1.36, 0, 1.36]) sheet([w.x + o, w.y - w.h / 2, w.z], [w.x + o, w.y + w.h / 2, w.z], long, 0.55); for (const o of [-0.9, 0.5]) sheet([w.x - w.w / 2, w.y + o, w.z], [w.x + w.w / 2, w.y + o, w.z], long, 0.5); }
    const mid = (WING.x0 + WING.x1) / 2, L = Math.hypot(mid - WING.x0, WING.ridge - WING.eave); for (let z = 29; z < 136; z += 16) for (const y of [13.5, 16, 18.5]) { const at: P = [mid - (mid - WING.x0) * (1 - y / L), WING.eave + ((WING.ridge - WING.eave) * y) / L, z]; sheet(at, [at[0], at[1], z + 8], 34, 0.5); } for (let z = 29; z < 136; z += 16) for (const o of [1, 4, 7]) { const f = (y: number): P => [mid - (mid - WING.x0) * (1 - y / L), WING.eave + ((WING.ridge - WING.eave) * y) / L, z + o]; sheet(f(13), f(19), 34, 0.5); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aU', new BufferAttribute(new Float32Array(u), 3)); g.setIndex(ix);
    const m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertexShader: 'attribute vec3 aU; varying vec3 vU, vP; void main() { vU = aU; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform float uTime; varying vec3 vU, vP; void main() { float a = sin(vU.x * 3.1416), n = texture2D(uNoise, vec2(vU.x * 0.35 + vP.x * 0.05, vU.y * 0.25 - uTime * 0.008)).r, near = smoothstep(0.4, 3.0, length(vP - cameraPosition)); gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * vU.z * 0.20 * a * a * (0.35 + 0.9 * n) * pow(1.0 - vU.y, 1.3) * near, 1.0); }` })); m.frustumCulled = false; m.renderOrder = 20; return m;
}
/** Dust that is seen only where the sun falls: a box of it follows the eye. */
function makeDust(n: number): Points<BufferGeometry, ShaderMaterial> {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => Math.random()), 3));
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uSunMap: shared.uSunMap, uSunMat: shared.uSunMat, uTime: shared.uTime, uSize: { value: 800 } }, vertexShader: /* glsl */ `uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMat; uniform float uTime, uSize; varying float vA;
        void main() { vec3 L = vec3(15.0, 7.0, 15.0), d = vec3(sin(uTime * 0.3 + position.y * 40.0) * 0.3 + uTime * 0.05, -uTime * 0.03 + sin(uTime * 0.2 + position.x * 50.0) * 0.2, cos(uTime * 0.25 + position.z * 45.0) * 0.3), p = cameraPosition + mod(position * L + d - cameraPosition, L) - L * 0.5; vec4 q = uSunMat * vec4(p, 1.0); vec4 v = viewMatrix * vec4(p, 1.0); float far = length(v.xyz); vA = (0.06 + 0.94 * texture(uSunMap, q.xyz)) * smoothstep(0.5, 1.5, far) * smoothstep(8.0, 4.0, far); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uSize * 0.012 * (0.5 + fract(position.x * 91.7)) / max(0.3, -v.z), 1.0, 7.0); }`, fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * vA * smoothstep(0.5, 0.1, r) * 0.9, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 21; return m;
}
/** Chips, sparks and dust thrown up: little squares that fall. */
function makeBits(n: number) {
    const p = new Float32Array(n * 3).fill(-99), c = new Float32Array(n * 4), v = new Float32Array(n * 3), life = new Float32Array(n); let at = 0, live = 0; const g = new BufferGeometry(), pa = new BufferAttribute(p, 3), ca = new BufferAttribute(c, 4); g.setAttribute('position', pa); g.setAttribute('aC', ca);
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uSize: { value: 800 } }, vertexShader: 'attribute vec4 aC; uniform float uSize; varying vec4 vC; void main() { vC = aC; vec4 v = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uSize * abs(aC.a) * 0.05 / max(0.2, -v.z), 1.0, 90.0); }', fragmentShader: 'varying vec4 vC; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vC.rgb, vC.r > 1.5 ? 1.0 : 0.34 * smoothstep(0.5, 0.0, r)); }' })); m.frustumCulled = false; m.renderOrder = 22;
    return { m, throw(x: number, y: number, z: number, k: number, col: [number, number, number], size: number, speed: number, vx = 0, vz = 0) { for (let i = 0; i < k; i++) { const a = Math.random() * 6.28, s = speed * Math.random(); p.set([x + (Math.random() - 0.5) * 0.2, y + 0.03, z + (Math.random() - 0.5) * 0.2], at * 3); v.set([Math.cos(a) * s + vx, speed * (0.2 + 0.7 * Math.random()), Math.sin(a) * s + vz], at * 3); c.set([...col, size * (0.5 + Math.random())], at * 4); life[at] = col[0] > 1.5 ? 0.25 + Math.random() * 0.3 : 0.5 + Math.random() * 0.6; at = (at + 1) % n; } live = 1.5; },
        step(dt: number) { if ((live -= dt) < 0) { m.visible = false; return; } m.visible = true; for (let i = 0; i < n; i++) { if (life[i]! <= 0) continue; life[i]! -= dt; const spark = c[i * 4]! > 1.5; v[i * 3 + 1]! -= (spark ? 12 : 1.5) * dt; for (let q = 0; q < 3; q++) p[i * 3 + q]! += v[i * 3 + q]! * dt; if (!spark) { for (let q = 0; q < 3; q++) v[i * 3 + q]! *= Math.exp(-3 * dt); c[i * 4 + 3]! *= 1 + dt * 1.2; } if (life[i]! <= 0) p[i * 3 + 1] = -99; } pa.needsUpdate = ca.needsUpdate = true; }, dispose() { g.dispose(); m.material.dispose(); } };
}
function makePost(samples: number, levels: number, even: number) {
    const light = { type: UnsignedInt101111Type, format: RGBFormat, internalFormat: 'R11F_G11F_B10F' } as const;
    const last = flat(/* glsl */ `uniform sampler2D b; uniform float rush, ratio, clock, hit, even, fade;
        vec3 film(vec3 x) { x *= 0.62; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        vec3 at(vec2 q) { return film(texture2D(t, q).rgb); } float lum(vec3 c) { return dot(c, vec3(0.30, 0.59, 0.11)); }
        // the edges evened out along the way they run (FXAA, Timothy Lottes' way), where the picture has none of it from the start
        vec3 smooth_(vec2 q) { vec3 c = at(q), x = at(q - px * 0.5), y = at(q + px * vec2(0.5, -0.5)), z = at(q + px * vec2(-0.5, 0.5)), w = at(q + px * 0.5); float la = lum(x), lb = lum(y), ld = lum(z), le = lum(w), lc = lum(c), lo = min(lc, min(min(la, lb), min(ld, le))), hi = max(lc, max(max(la, lb), max(ld, le))); if (hi - lo < max(0.03, hi * 0.09)) return clamp(c + (c * 4.0 - x - y - z - w) * 0.16, 0.0, 1.0); vec2 d = vec2((ld + le) - (la + lb), (la + ld) - (lb + le)); d = clamp(d / (min(abs(d.x), abs(d.y)) + max((la + lb + ld + le) * 0.03, 0.008)), -6.0, 6.0) * px; vec3 f = 0.5 * (at(q - d / 6.0) + at(q + d / 6.0)), g = f * 0.5 + 0.25 * (at(q - d * 0.5) + at(q + d * 0.5)); float lg = lum(g); return lg < lo || lg > hi ? f : g; }
        void main() {
            vec2 m = vUv - 0.5; float r = length(m * vec2(ratio, 1.0)); vec2 q = vUv; vec3 c = even > 0.5 ? smooth_(q) : at(q);
            float k = rush * smoothstep(0.34, 1.0, r); if (k > 0.004) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 5; i++) c += at(q - m * k * (float(i) + j) / 5.0 * 0.05); c /= 6.0; }
            // a worn lens: the colours part a little towards the edge, more when one is hit
            float s = (0.0012 + 0.010 * hit) * smoothstep(0.35, 1.0, r); if (s > 0.0004) { c.r = mix(c.r, at(q + m * s).r, 0.8); c.b = mix(c.b, at(q - m * s).b, 0.8); }
            c += film(texture2D(b, q).rgb * 0.085); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.18); c = mix(c * vec3(0.86, 0.98, 1.10) + vec3(0.004, 0.006, 0.014), c * vec3(1.03, 1.0, 0.95), smoothstep(0.0, 0.5, l)); c *= 1.0 - 0.36 * smoothstep(0.5, 1.2, r);
            c = pow(max(c, 0.0), vec3(1.0 / 2.2)); float n = fract(sin(dot(gl_FragCoord.xy + fract(clock) * 91.0, vec2(12.9898, 78.233))) * 43758.5) - 0.5; c += n * 0.026 * (1.0 - l); gl_FragColor = vec4(mix(c, vec3(0.03), fade), 1.0);
        }`, { b: { value: null }, rush: { value: 0 }, ratio: { value: 1.7 }, clock: { value: 0 }, hit: { value: 0 }, even: { value: even }, fade: { value: 0 } });
    const glow = makeGlow({ samples, main: light, small: light, levels, from: 1.7, most: 16, last }); return { u: last.uniforms, resize: glow.resize, draw: (r: WebGLRenderer, s: Scene, c: Camera) => glow.draw(r, s, c), dispose: glow.dispose };
}

export class FactoryView {
    readonly cam = new PerspectiveCamera(66, 1.7, 0.08, 260); readonly rider: RiderView; shot: Shot = 'menu';
    private r: WebGLRenderer; private scene = new Scene(); private set; private size_ = new Pace(); private w = 1; private h = 1; private drawn: readonly [number, number] = [1, 1]; private mat = material(); private art = material({ clear: true }); private geos: BufferGeometry[] = []; private sunT; private meT; private meCam = new OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 9); private meScene = new Scene(); private dark = new ShaderMaterial({ side: DoubleSide, colorWrite: false, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main() { vec3 transformed = position;\n#ifdef USE_SKINNING\n#include <skinbase_vertex>\n#include <skinning_vertex>\n#endif\ngl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(transformed, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }); private post; private dust; private beams; private bits; private wear: Wardrobe; private loose: LooseView; private company: Company;
    private t = 0; private way = Math.PI / 2; private dist = 4.4; private eye = new Vector3(); private aim = new Vector3(); private snap = true; private shake = 0; private hit = 0; private fov = 66; private dip = 0; private menuT = 0; private tall = 0; private puff = 0;

    constructor(readonly canvas: HTMLCanvasElement, readonly level: Level, worn: Group, readonly grade: Grade, furniture: Furniture) {
        const s = this.set = GRADES[grade]; this.r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); this.r.autoClear = false; this.r.setPixelRatio(1); this.r.info.autoReset = false;
        shared.uNoise.value = noise(); shared.uArt.value = paint(); const f = floorShade(level), ao = new DataTexture(f.data, f.w, f.h, RedFormat, UnsignedByteType); ao.magFilter = ao.minFilter = LinearFilter; ao.unpackAlignment = 1; ao.needsUpdate = true; shared.uAo.value = ao;
        const house = makeHouse(level); for (const g of house.rooms) { const m = new Mesh(g, this.mat); this.scene.add(m); } const glass = new Mesh(house.glass, this.mat); glass.frustumCulled = false; this.scene.add(glass); const b = new Build(); hang(b); const art = new Mesh(b.done(), this.art); art.frustumCulled = false; art.renderOrder = 5; this.scene.add(art); this.geos.push(...house.shade, house.glass, art.geometry);
        this.wear = new Wardrobe(worn); this.rider = new RiderView(this.wear, this.mat); this.loose = new LooseView(furniture, level, this.mat); this.company = new Company(level, this.wear, this.mat, s.others); this.scene.add(this.rider.root, this.loose.root, this.company.root); this.beams = makeBeams(level); this.dust = makeDust(s.dust); this.bits = makeBits(160); this.scene.add(this.beams, this.dust, this.bits.m);
        // the sun's shadows of the house itself: drawn once
        this.sunT = depthMap(s.sun); this.meT = depthMap(s.me); const sun = new OrthographicCamera(), scene = new Scene(); for (const g of house.shade) scene.add(new Mesh(g, this.dark)); sun.position.copy(SUN).multiplyScalar(200).add(C.set(0, 10, 60)); sun.up.set(0, 1, 0); sun.lookAt(C); sun.updateMatrixWorld(); const inv = sun.matrixWorld.clone().invert(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const x of [-X - 1, X + 1]) for (const y of [-5, 31]) for (const z of [-Z - 1, WING.z1 + 1]) { if (z > Z + 2 && x < -5) continue; A.set(x, y, z).applyMatrix4(inv); x0 = Math.min(x0, A.x); x1 = Math.max(x1, A.x); y0 = Math.min(y0, A.y); y1 = Math.max(y1, A.y); z0 = Math.min(z0, A.z); z1 = Math.max(z1, A.z); }
        Object.assign(sun, { left: x0, right: x1, bottom: y0, top: y1, near: -z1, far: -z0 }); sun.updateProjectionMatrix(); this.r.setRenderTarget(this.sunT); this.r.clear(); this.r.render(scene, sun); this.r.setRenderTarget(null); shared.uSunMat.value.copy(HALF).multiply(sun.projectionMatrix).multiply(inv); shared.uSunMap.value = this.sunT.depthTexture; shared.uMeMap.value = this.meT.depthTexture;
        this.post = makePost(s.samples, s.levels, s.even);
    }
    get size() { return this.drawn; } get scale() { return this.size_.scale; } get counts() { return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles }; }
    resize(w: number, h: number) { this.w = w; this.h = h; const k = Math.min(Math.min(2, devicePixelRatio || 1), Math.sqrt(this.set.points / Math.max(1, w * h))) * this.size_.scale, pw = Math.max(2, Math.round(w * k)), ph = Math.max(2, Math.round(h * k)); if (this.canvas.width !== pw || this.canvas.height !== ph) this.r.setSize(pw, ph, false); this.drawn = [pw, ph]; this.post.resize(pw, ph); this.cam.aspect = w / h; for (const m of [this.dust.material, this.bits.m.material]) m.uniforms.uSize!.value = ph; }
    pace(ms: number) { if (this.size_.tell(ms, 0)) this.resize(this.w, this.h); }
    /** Cut to the rider at once. */
    cut() { this.snap = true; }

    happened(e: Event, r: Rider) {
        if (e.type === 'land') { const k = Math.min(1, e.hard / 13); this.shake = Math.max(this.shake, k * 0.5); this.dip = Math.max(this.dip, k * 0.45); this.rider.jolt(k); if (e.hard > 3) this.bits.throw(r.x, r.y, r.z, Math.round(4 + 16 * k), [0.55, 0.47, 0.36], 1.6 + 2.4 * k, 1.2 + 1.6 * k); }
        else if (e.type === 'crash') { this.shake = 1; this.hit = 1; this.bits.throw(r.x, r.y + 0.2, r.z, 26, [0.55, 0.47, 0.36], 3.4, 2.6); } else if (e.type === 'bump') { this.shake = Math.max(this.shake, e.k * 0.5); } else if (e.type === 'grind' && e.pipe) this.shake = Math.max(this.shake, 0.15);
    }
    /** From one's head to where the camera would be: how far of it is free (0..1). */
    private clear(from: Vector3, to: Vector3): number { const n = 14; for (let i = 1; i <= n; i++) { const t = i / n, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t; for (const [dx, dz] of [[0, 0], [0.22, 0.22], [-0.22, -0.22]] as const) if (this.level.solid(x + dx, z + dz, y - 0.18, 0, 0.36)) return (i - 1) / n; } return 1; }

    draw(r: Rider, inp: Input, dt: number) {
        this.t += dt; shared.uTime.value = this.t; this.rider.update(r, inp, dt); this.loose.update(); const k = (s: number) => (this.snap ? 1 : 1 - Math.exp(-s * dt)), v = speedOf(r), moving = r.air || r.down > 0 ? Math.hypot(r.vx, r.vz) > 1.5 : true;
        if (r.rail >= 0 && this.level.rails[r.rail]!.pipe) this.bits.throw(r.x, r.y + 0.2, r.z, Math.random() < 0.7 ? 2 : 1, [7, 4, 1.4], 0.35, 1.6, Math.sin(this.way) * v * 0.3, Math.cos(this.way) * v * 0.3); if (!r.air && v > 9 && Math.abs(inp.steer) > 0.6 && (this.puff -= dt) < 0) { this.puff = 0.06; this.bits.throw(r.x, r.y, r.z, 1, [0.5, 0.45, 0.38], 1.1, 0.5); }
        // --- the eye: behind the way one goes, lower when it is fast, never in a wall
        const c = this.cam, to = r.air && !r.lift ? (r.vert ? this.way : moving ? Math.atan2(r.vx, r.vz) : this.way) : r.rail >= 0 && r.railSide < 0 ? r.yaw + Math.PI : r.yaw - r.about; this.way += wrap(to - this.way) * k(r.air ? 2.6 : r.vert ? 3 : 4.6); this.way = wrap(this.way);
        const low = r.lift ? r.y : this.level.ground(r.x, r.z, r.y + 0.1, 0).h, air = Math.max(0, Math.min(6, r.y - (low < -50 ? r.y : low))); this.tall += (air - this.tall) * k(3); this.dip *= Math.exp(-7 * dt); let wide = 66 + 13 * Math.min(1, v / 20);
        if (this.shot === 'menu') { this.menuT += dt * 0.16; this.way = r.yaw + 2.5 + Math.sin(this.menuT) * 0.7; wide = 44; }
        const menu = this.shot === 'menu', back = menu ? 4.0 : 3.9 + 0.055 * v + 0.28 * this.tall, high = menu ? 0.75 : 1.5 + 0.20 * this.tall; A.set(r.x, r.y + (menu ? 0.98 : 1.28) - this.dip * 0.5, r.z); if (menu) A.addScaledVector(D.set(Math.cos(this.way), 0, -Math.sin(this.way)), this.w > this.h ? 0.95 : 0);
        if (this.snap) this.aim.copy(A); else { this.aim.x += (A.x - this.aim.x) * k(22); this.aim.z += (A.z - this.aim.z) * k(22); this.aim.y += (A.y - this.aim.y) * k(14); }
        const slope = r.air ? 0 : Math.max(-0.55, Math.min(0.5, r.gx * Math.sin(this.way) + r.gz * Math.cos(this.way))); D.set(-Math.sin(this.way) * back, high - slope * back * 0.72, -Math.cos(this.way) * back).add(this.aim); const free = this.clear(this.aim, D), want = Math.max(0.22, free); this.dist += (want - this.dist) * (want < this.dist || this.snap ? 1 : k(3)); D.sub(this.aim).multiplyScalar(this.dist).add(this.aim); if (this.snap) this.eye.copy(D); else this.eye.lerp(D, k(want < 0.95 ? 30 : 16)); if (this.clear(this.aim, this.eye) < 1) this.eye.copy(D);
        this.shake *= Math.exp(-6 * dt); this.hit *= Math.exp(-3.2 * dt); const q = this.shake * 0.09; c.position.copy(this.eye).add(C.set(Math.sin(this.t * 61) * q, Math.sin(this.t * 73 + 1) * q, Math.sin(this.t * 67 + 2) * q)); C.copy(this.aim).addScaledVector(D.set(Math.sin(this.way), 0, Math.cos(this.way)), menu ? 0 : 1.2); C.y += menu ? -0.1 : 0.05 + slope * 1.0; c.up.copy(UP); c.lookAt(C); c.rotateZ(-r.lean * 0.10 * (menu ? 0 : 1)); this.fov += (wide - this.fov) * k(3); c.fov = this.w < this.h ? Math.min(92, this.fov * 1.18) : this.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.snap = false;
        this.company.draw(r, c, dt);
        // --- the rider's own shadow in the sun, and under them
        const g = low < -50 ? floorOf(placeAt(r.y, r.z)) : low; (shared.uMe.value as Vector4).set(r.x, g, r.z, r.y - g); shared.uMeWay.value.set(Math.sin(r.yaw), 0, Math.cos(r.yaw)); const s = this.meCam; s.position.set(r.x, r.y + 0.8, r.z).addScaledVector(SUN, 4); s.up.copy(UP); s.lookAt(C.set(r.x, r.y + 0.8, r.z)); s.far = 16; s.updateProjectionMatrix(); s.updateMatrixWorld(); shared.uMeMat.value.copy(HALF).multiply(s.projectionMatrix).multiply(D2.copy(s.matrixWorld).invert());
        this.r.info.reset(); this.meScene.add(this.rider.root); this.meScene.overrideMaterial = this.dark; shared.uMeMap.value = null; this.r.setRenderTarget(this.meT); this.r.clear(); this.r.render(this.meScene, s); this.scene.add(this.rider.root); shared.uMeMap.value = this.meT.depthTexture; this.r.setRenderTarget(null);
        this.bits.step(dt); const u = this.post.u; u.rush!.value = menu ? 0 : Math.max(0, Math.min(1, (v - 10) / 12)); u.clock!.value = this.t; u.hit!.value = this.hit; this.post.draw(this.r, this.scene, c);
    }
    set mates(l: readonly Mate[]) { this.company.mates = l; }
    nameAt(m: Mate) { const p = this.company.nameAt(m, this.cam); return p && { x: p.x * this.w, y: p.y * this.h, d: p.d }; }
    /** Wood flies where somebody rode into it. */
    knocked(x: number, y: number, z: number, k: number) { this.bits.throw(x, y + 0.5, z, Math.round(3 + 6 * k), [0.62, 0.44, 0.24], 0.5, 1.6 + k); }
    set fade(v: number) { this.post.u.fade!.value = v; }
    dispose() { for (const g of this.geos) g.dispose(); this.loose.dispose(); this.company.dispose(); this.wear.dispose(); this.bits.dispose(); this.dust.geometry.dispose(); this.dust.material.dispose(); this.beams.geometry.dispose(); this.beams.material.dispose(); this.mat.dispose(); this.art.dispose(); this.dark.dispose(); this.post.dispose(); this.sunT.dispose(); this.meT.dispose(); for (const t of [shared.uNoise, shared.uAo, shared.uArt]) { t.value?.dispose(); t.value = null; } shared.uSunMap.value = shared.uMeMap.value = null; this.r.dispose(); }
}
const D2 = new Matrix4(); void PlaneGeometry;
