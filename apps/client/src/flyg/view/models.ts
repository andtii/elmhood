// The models (models/*.glb, made with Sculta from models/src), fetched when one goes in, and hung on their joints:
// the ship with its ramp, legs and flames; the flyer, moved by what they do; the pad, the portal, the parachute.
import { AdditiveBlending, BufferAttribute, CircleGeometry, ConeGeometry, Group, Mesh, MeshStandardMaterial, ShaderMaterial, type BufferGeometry, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { hazed } from './hazed.ts';

const URLS = { ship: new URL('../models/ship.glb', import.meta.url).href, person: new URL('../models/person.glb', import.meta.url).href, things: new URL('../models/things.glb', import.meta.url).href };
export type Models = Record<keyof typeof URLS, Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>>;

/** Every part by its name, its points in metres (the files hold them as small whole numbers). */
export async function loadModels(names: (keyof typeof URLS)[] = ['ship', 'person', 'things']): Promise<Models> {
    const l = new GLTFLoader(), out = {} as Models;
    await Promise.all(names.map(async (k) => {
        const m = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>(), g = (await l.loadAsync(URLS[k])).scene; g.updateMatrixWorld(true);
        g.traverse((o) => { const e = o as Mesh<BufferGeometry, MeshStandardMaterial>; if (!e.isMesh) return; const p = e.geometry.getAttribute('position'), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i); } e.geometry.setAttribute('position', new BufferAttribute(a, 3)); e.geometry.applyMatrix4(e.matrixWorld); e.geometry.computeBoundingSphere(); m.set(e.name || e.parent!.name, new Mesh(e.geometry, e.material)); });
        out[k] = m;
    })); return out;
}
/** Seen through the land's haze, its lights bright enough to glow. */
export function dress(all: Models, env: Texture) {
    const seen = new Set<MeshStandardMaterial>();
    for (const set of Object.values(all)) for (const m of set.values()) { m.castShadow = m.receiveShadow = !m.material.transparent; if (seen.has(m.material)) continue; seen.add(m.material); m.material.envMap = env; m.material.envMapIntensity = 0.75; if (m.material.emissive.getHex()) m.material.emissiveIntensity = 5; if (m.material.transparent) m.material.depthWrite = false; hazed(m.material); }
}
export function dropModels(all: Models) { for (const s of Object.values(all)) for (const m of s.values()) { m.geometry.dispose(); m.material.dispose(); } }

const flameMat = () => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -normalize(p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float t, k; varying vec2 vUv; varying vec3 vN, vV; void main() { float a = 1.0 - vUv.y, f = 0.75 + 0.25 * sin(vUv.y * 34.0 + t * 46.0) , e = pow(abs(dot(vN, vV)), 1.6); vec3 c = mix(vec3(0.55, 0.20, 1.0), vec3(0.75, 0.95, 1.0), smoothstep(0.35, 1.0, a)); gl_FragColor = vec4(c * a * a * f * e * 7.0 * k, 1.0); }' });
/** A jet's flame, `r` wide and `l` long, its root at its own middle, down along -y. */
function flame(m: ShaderMaterial, r: number, l: number) { const g = new ConeGeometry(r, l, 20, 1, true); g.rotateX(Math.PI); g.translate(0, -l / 2, 0); return new Mesh(g, m); }

/** The funnel's light: gills of violet and gold turning inwards, shut like a skin over the way in while one flies. */
const gillMat = () => new ShaderMaterial({ transparent: true, side: 2, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 p; void main() { p = position.xy; vec3 q = position; q.z -= 1.6 * (1.0 - dot(p, p)); q.xy *= vec2(4.9, p.y < 0.0 ? 2.5 : 3.7); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }', fragmentShader: 'uniform float t, k; varying vec2 p; void main() { float r = length(p), a = atan(p.y, p.x), g = 0.5 + 0.5 * sin(a * 28.0 + sin(r * 7.0 - t * 3.0) * 0.8), w = 0.5 + 0.5 * sin(r * 16.0 - t * 9.0); vec3 c = mix(vec3(0.24, 0.05, 0.42), vec3(0.62, 0.25, 1.0), g * 0.7 + w * 0.3) * (0.5 + 1.1 * k); c += vec3(1.0, 0.85, 1.0) * pow(max(0.0, 1.0 - r), 2.2) * (0.8 + 2.2 * k); c = mix(c, vec3(0.93, 0.42, 0.05), smoothstep(0.72, 1.0, r) * 0.8); gl_FragColor = vec4(c, smoothstep(0.02, 0.25, k)); }' });

export type Ship = { root: Group; ramp: Group; set(ramp: number, legs: number, push: number, t: number): void; dispose(): void };
/** Kantarellen: its nose along -z, its middle in the middle, standing 3.75 m over what its feet stand on. */
export function makeShip(m: Models): Ship {
    const root = new Group(), ramp = new Group(), legs = m.ship.get('legs')!, fire = flameMat(), fl: Mesh[] = [], gill = gillMat(), lid = new Mesh(new CircleGeometry(1, 72, 0, Math.PI * 2), gill); lid.position.z = 6.75; lid.renderOrder = 15; root.add(lid);
    ramp.position.set(0, -1.5, 6.55); for (const [n, e] of m.ship) if (n === 'ramp') { e.position.set(0, 1.5, -6.55); ramp.add(e); } else root.add(e); m.ship.get('glass')!.renderOrder = 20; root.add(ramp);
    for (const s of [-1, 1]) { const f = flame(fire, 0.52, 7); f.position.set(s * 4.15, 0.35, 2.3); f.rotation.x = -Math.PI / 2; root.add(f); fl.push(f); }
    return { root, ramp, set(open, down, push, t) { ramp.rotation.x = (1 - open) * -2.0; ramp.scale.setScalar(open < 0.02 ? 0.001 : 1); legs.visible = down > 0.02; lid.visible = open < 0.02 && push > 0; gill.uniforms.t!.value = t; gill.uniforms.k!.value = push; legs.position.y = (1 - down) * 1.9; fire.uniforms.t!.value = t; fire.uniforms.k!.value = push; for (const f of fl) f.scale.set(1, 0.35 + push * 1.1, 1); }, dispose() { fire.dispose(); gill.dispose(); lid.geometry.dispose(); for (const f of fl) f.geometry.dispose(); } };
}

export type Pose = 'stand' | 'walk' | 'sit' | 'jet' | 'hang' | 'land';
type Bend = { lean: number; hip: number; hip2: number; knee: number; knee2: number; arm: number; arm2: number; out: number; elbow: number; head: number; up: number };
const BENDS: Record<Pose, Bend> = {
    stand: { lean: 0, hip: 0.02, hip2: -0.02, knee: -0.05, knee2: -0.05, arm: 0.06, arm2: 0.0, out: 0.12, elbow: 0.25, head: 0, up: 0 },
    walk: { lean: -0.08, hip: 0, hip2: 0, knee: -0.2, knee2: -0.2, arm: 0, arm2: 0, out: 0.12, elbow: 0.55, head: 0.05, up: 0 },
    sit: { lean: 0.12, hip: 1.5, hip2: 1.5, knee: -1.45, knee2: -1.45, arm: 0.95, arm2: 0.95, out: 0.02, elbow: 0.7, head: 0, up: 0 },
    jet: { lean: -1.18, hip: -0.10, hip2: 0.10, knee: -0.22, knee2: -0.42, arm: -0.35, arm2: -0.35, out: 0.62, elbow: 0.25, head: 0.85, up: 0 },
    hang: { lean: 0.06, hip: 0.42, hip2: 0.22, knee: -0.55, knee2: -0.40, arm: 2.75, arm2: 2.75, out: 0.28, elbow: 0.22, head: -0.12, up: 0 },
    land: { lean: -0.30, hip: 1.05, hip2: 0.55, knee: -1.5, knee2: -1.05, arm: 0.5, arm2: -0.6, out: 0.55, elbow: 0.5, head: 0.2, up: -0.30 },
};
export type Person = { root: Group; pose: Pose; step: number; push: number; tick(dt: number, t: number): void; cut(): void; dispose(): void };
/** The flyer, facing -z, the feet at the middle's height. The joints are the numbers in models/src/person.sculta. */
export function makePerson(m: Models): Person {
    const root = new Group(), hips = new Group(), head = new Group(), P = (n: string) => m.person.get(n), fire = flameMat(), geos: BufferGeometry[] = []; root.add(hips); hips.position.y = 0.95; hips.add(head); head.position.y = 0.55; head.rotation.order = 'YXZ';
    const hang = (to: Group, x: number, y: number, copy: boolean, ...names: string[]) => { for (const n of names) { const e = P(n); if (!e) continue; const c = copy ? new Mesh(e.geometry, e.material) : e; c.castShadow = c.receiveShadow = true; c.position.set(-x, -y, 0); to.add(c); } };
    hang(hips, 0, 0.95, false, 'body_suit', 'body_shell', 'body_dark', 'body_glow'); hang(head, 0, 1.5, false, 'head_suit', 'head_visor', 'head_shell');
    const side = [1, -1].map((s) => {
        const all = new Group(), arm = new Group(), fore = new Group(), thigh = new Group(), shin = new Group(), c = s < 0; all.scale.x = s; hips.add(all); all.add(arm, thigh); arm.add(fore); thigh.add(shin);
        arm.position.set(0.225, 0.47, 0); fore.position.set(0, -0.29, 0); thigh.position.set(0.115, -0.02, 0); shin.position.set(0, -0.43, 0);
        hang(arm, 0.225, 1.42, c, 'arm_suit'); hang(fore, 0.225, 1.13, c, 'fore_suit', 'fore_shell', 'fore_dark'); hang(thigh, 0.115, 0.93, c, 'thigh_suit', 'thigh_shell'); hang(shin, 0.115, 0.5, c, 'shin_suit', 'shin_shell', 'shin_dark', 'shin_glow');
        const a = flame(fire, 0.05, 1.5), b = flame(fire, 0.038, 1.1); a.position.set(0.098, -0.34, 0.022); b.position.set(0, -0.31, 0.112); shin.add(a, b); geos.push(a.geometry, b.geometry); return { arm, fore, thigh, shin };
    });
    const now = { ...BENDS.stand }; let snap = true;
    return {
        root, pose: 'stand', step: 0, push: 0, cut() { snap = true; },
        tick(dt, t) {
            const w = { ...BENDS[this.pose] }; if (this.pose === 'walk') { const s = Math.sin(this.step), c = Math.cos(this.step); w.hip = 0.62 * s; w.hip2 = -0.62 * s; w.knee = -0.15 - 0.75 * Math.max(0, c); w.knee2 = -0.15 - 0.75 * Math.max(0, -c); w.arm = -0.5 * s; w.arm2 = 0.5 * s; w.up = -0.02 + 0.03 * Math.abs(c); }
            if (this.pose === 'jet' || this.pose === 'hang') { const j = Math.sin(t * 2.1) * 0.05; w.hip += j; w.hip2 -= j; w.arm += j * 0.5; w.arm2 -= j * 0.5; } if (this.pose === 'stand') w.up = Math.sin(t * 1.6) * 0.004;
            const k = snap ? 1 : 1 - Math.exp(-dt * (this.pose === 'walk' ? 16 : 6)); snap = false; for (const n of Object.keys(now) as (keyof Bend)[]) now[n] += (w[n] - now[n]) * k;
            hips.rotation.x = now.lean; hips.position.y = 0.95 + now.up; head.rotation.x = now.head; const [a, b] = side as [typeof side[0], typeof side[0]];
            a.thigh.rotation.x = now.hip - now.lean * (this.pose === 'jet' ? 0 : 1); b.thigh.rotation.x = now.hip2 - now.lean * (this.pose === 'jet' ? 0 : 1); a.shin.rotation.x = now.knee; b.shin.rotation.x = now.knee2; a.arm.rotation.set(now.arm, 0, now.out); b.arm.rotation.set(now.arm2, 0, now.out); a.fore.rotation.x = now.elbow; b.fore.rotation.x = now.elbow;
            fire.uniforms.t!.value = t; fire.uniforms.k!.value = this.push; 
        },
        dispose() { fire.dispose(); for (const g of geos) g.dispose(); },
    };
}
/** A group of the parts whose names begin with `name`. */
export function partsOf(m: Models, name: string) { const g = new Group(); for (const [n, e] of m.things) if (n.startsWith(`${name}_`)) g.add(e); return g; }
