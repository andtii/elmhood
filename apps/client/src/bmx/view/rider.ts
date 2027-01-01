// The bike, and the one who rides it: the clothes from models/ on a skeleton posed here from how one rides a BMX, standing
// on the pedals with the hands on the grips. The feet follow the cranks, the hands the bars; in a tailwhip the frame goes
// round under the feet, in a barspin the bars under the hands, and in a fall they part.
import { Bone, BufferAttribute, Color, Group, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Group as Model, type MeshStandardMaterial, type ShaderMaterial } from 'three';
import { ARM, B, FORE, FRONT, NAMES, NO, SHIN, THIGH, V, basis, bend, skin, type Name } from '../../portalgame/body.ts';
import { MAT } from '../level.ts';
import { speedOf, type Input, type Rider } from '../sim.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Build, type P } from './build.ts';
import { KIND } from './glsl.ts';

const TORSO = { hips: 0.17, spine: 0.17, chest: 0.17 }, WEAR: Record<string, Partial<Record<Name, number>>> = {
    jacket: { ...TORSO, armL: 0.075, foreL: 0.065, armR: 0.075, foreR: 0.065, head: 0.03 }, pants: { hips: 0.15, thighL: 0.10, shinL: 0.095, thighR: 0.10, shinR: 0.095 }, gloves: { handL: 0.05, handR: 0.05 },
    helmet: { head: 1 }, skin: { head: 1 }, hair: { head: 1 }, eyes: { head: 1 },
};
const CLOTH = new Set(['jacket', 'pants', 'gloves', 'hair', 'shoe']), GLOSS: Record<string, number> = { helmet: 0.7, eyes: 0.8, skin: 0.06, sole: 0.05 };
/** A model's colour and kind, put at its corners (glsl.ts). */
function dyed(g: BufferGeometry, part: string, c0: Color): BufferGeometry {
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.getAttribute('position').count, t = new Uint8Array(n * 4), k = new Float32Array(n * 2), c = c0.clone().convertLinearToSRGB(); for (let i = 0; i < n; i++) { t.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); k[i * 2] = CLOTH.has(part) ? KIND.cloth : KIND.smooth; k[i * 2 + 1] = GLOSS[part] ?? 0; }
    g.setAttribute('aTint', new BufferAttribute(t, 4, true)); g.setAttribute('aKind', new BufferAttribute(k, 2)); g.setAttribute('aUv', new BufferAttribute(new Float32Array(n * 2), 2)); return g;
}

// ---- the bike, in metres, its wheels on y 0, looking along +z
const WHEEL = 0.25, REAR: P = [0, WHEEL, -0.43], AXLE: P = [0, WHEEL, 0.53], CRANK = V(0, 0.285, -0.05), ARMLEN = 0.165, GRIP = V(0.335, 0.965, 0.315), HEAD = V(0, 0.64, 0.385), STEER = V(0, 0.966, -0.259).normalize();
const CHROME = '#dfe3e4';
function wheel(b: Build) {
    b.as(KIND.tyre, '#111111'); b.ring([0, 0, 0], WHEEL - 0.027, 0.027, 48, 10, 1); b.as(MAT.steel, '#25d0c0', 0.6); b.ring([0, 0, 0], WHEEL - 0.062, 0.013, 40, 8, 1.3); b.as(MAT.steel, '#c8ccce', 0.8);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, c = a + (i % 4 < 2 ? 0.55 : -0.55), s = i % 2 ? 1 : -1; b.pipe([[s * 0.032, Math.cos(c) * 0.022, Math.sin(c) * 0.022], [0, Math.cos(a) * (WHEEL - 0.066), Math.sin(a) * (WHEEL - 0.066)]], 0.0016, 3, false); }
    b.as(MAT.steel, '#303438', 0.5); b.pipe([[-0.045, 0, 0], [0.045, 0, 0]], 0.02, 12); b.as(MAT.steel, CHROME, 0.9); for (const s of [-1, 1]) b.pipe([[s * 0.058, 0, 0], [s * 0.165, 0, 0]], 0.019, 12);
}
function frame(b: Build, PAINT: string) {
    const bb: P = [0, CRANK.y, CRANK.z], top: P = [0, 0.70, 0.365], low: P = [0, 0.60, 0.392], seat: P = [0, 0.545, -0.165]; b.as(MAT.steel, PAINT, 0.35); b.pipe([bb, low], 0.022, 10); b.pipe([seat, top], 0.019, 10); b.pipe([bb, seat], 0.017, 10); b.pipe([[0, 0.575, 0.402], [0, 0.725, 0.361]], 0.026, 12); b.pipe([[-0.036, bb[1], bb[2]], [0.036, bb[1], bb[2]]], 0.026, 12);
    for (const s of [-1, 1]) { b.pipe([[s * 0.02, bb[1], bb[2] - 0.02], [s * 0.05, bb[1] - 0.015, bb[2] - 0.15], [s * 0.056, REAR[1], REAR[2]]], 0.011, 8); b.pipe([[s * 0.013, 0.515, -0.155], [s * 0.05, 0.42, -0.26], [s * 0.056, REAR[1], REAR[2]]], 0.010, 8); }
    b.as(MAT.steel, CHROME, 0.9); b.pipe([seat, [0, 0.60, -0.185]], 0.0135, 8); b.as(KIND.smooth, '#15151a', 0.25); b.pipe([[0, 0.605, -0.315], [0, 0.625, -0.26], [0, 0.628, -0.18], [0, 0.622, -0.09]], 0.026, 8); for (const s of [-1, 1]) b.pipe([[s * 0.045, 0.612, -0.315], [s * 0.022, 0.622, -0.22], [0, 0.620, -0.11]], 0.024, 8);
    b.as(MAT.steel, '#3a3e42', 0.5); for (const y of [0.052, -0.052]) b.pipe([[-0.042, bb[1] + y, bb[2]], [-0.042, REAR[1] + y * 0.45, REAR[2]]], 0.0045, 4, false);
}
function bars(b: Build, PAINT: string) {
    b.as(MAT.steel, PAINT, 0.35); for (const s of [-1, 1]) b.pipe([[s * 0.01, 0.585, 0.40], [s * 0.052, 0.545, 0.425], [s * 0.058, 0.44, 0.465], [s * 0.060, AXLE[1], AXLE[2]]], 0.0145, 10);
    b.as(MAT.steel, '#26292c', 0.5); b.box(-0.03, 0.03, 0.725, 0.775, 0.335, 0.425);
    b.as(MAT.steel, CHROME, 0.95); b.pipe([[-0.06, 0.765, 0.41], [0.06, 0.765, 0.41]], 0.012, 8); for (const s of [-1, 1]) b.pipe([[s * 0.06, 0.765, 0.41], [s * 0.085, 0.79, 0.404], [s * 0.165, 0.945, 0.362], [s * 0.195, 0.965, 0.353], [s * 0.37, 0.975, 0.308]], 0.0115, 8); b.pipe([[-0.146, 0.905, 0.372], [0.146, 0.905, 0.372]], 0.009, 8);
    b.as(KIND.smooth, '#25d0c0', 0.08); for (const s of [-1, 1]) { b.pipe([[s * 0.245, 0.968, 0.340], [s * 0.385, 0.976, 0.304]], 0.0175, 10); b.pipe([[s * 0.245, 0.968, 0.340], [s * 0.251, 0.968, 0.3385]], 0.027, 10); }
}
function cranks(b: Build) { b.as(MAT.steel, '#25282b', 0.5); for (const s of [-1, 1]) b.pipe([[s * 0.062, 0, 0], [s * 0.072, 0, s * ARMLEN]], 0.0135, 8); b.pipe([[-0.07, 0, 0], [0.07, 0, 0]], 0.012, 8); b.as(MAT.steel, '#ffc42e', 0.5); b.ring([-0.042, 0, 0], 0.044, 0.010, 25, 5, 0.5); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.pipe([[-0.042, 0, 0], [-0.042, Math.cos(a) * 0.044, Math.sin(a) * 0.044]], 0.005, 4, false); } }
function pedal(b: Build) { b.as(KIND.smooth, '#25d0c0', 0.3); b.box(-0.05, 0.05, -0.009, 0.009, -0.048, 0.048); b.as(MAT.steel, CHROME, 0.9); b.pipe([[-0.055, 0, 0], [0.055, 0, 0]], 0.007, 6); }

const P1 = V(0, 0, 0), P2 = V(0, 0, 0), P3 = V(0, 0, 0), P4 = V(0, 0, 0), P5 = V(0, 0, 0), Q = new Quaternion(), Q2 = new Quaternion(), M4 = new Matrix4(), XA = V(1, 0, 0), YA = V(0, 1, 0), ZA = V(0, 0, 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t, soft = (t: number) => t * t * (3 - 2 * t);

/** What one wears and rides: the jacket's colour and the bike's. One's own is the black one on pink. */
export type Look = { jacket: string | null; paint: string };
export const OWN: Look = { jacket: null, paint: '#ff4fa0' };
export const LOOKS: readonly Look[] = [['#1c6fd1', '#ffc42e'], ['#e3b112', '#2a7fff'], ['#178a55', '#ff7a2e'], ['#c2358f', '#35e0c8'], ['#e8622c', '#e9e4d8'], ['#6a48d8', '#9dff4f'], ['#17a3b8', '#ff4a3d'], ['#b7332f', '#59d3ff']].map(([jacket, paint]) => ({ jacket: jacket!, paint: paint! }));
/** Clothes and bikes, each made once and worn by all who have that look. */
export class Wardrobe {
    private made = new Map<string, BufferGeometry>(); constructor(private worn: Model) { worn.updateMatrixWorld(true); }
    private once(key: string, f: () => BufferGeometry) { let g = this.made.get(key); if (!g) this.made.set(key, (g = f())); return g; }
    bike(f: (b: Build, paint: string) => void, paint = '') { return this.once(`${[wheel, frame, bars, cranks, pedal].indexOf(f)}${paint}`, () => { const b = new Build(); f(b, paint); return b.done(); }); }
    private clothes(shoes: boolean, jacket: string | null) {
        const all: BufferGeometry[] = []; this.worn.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const named = (n: string) => !!WEAR[n] || n === 'shoe' || n === 'sole', part = named(m.name) ? m.name : m.parent!.name, shoe = part === 'shoe' || part === 'sole'; if (shoe !== shoes || (!shoe && !WEAR[part])) return; const g = dyed(m.geometry.clone().applyMatrix4(m.matrixWorld), part, part === 'jacket' && jacket ? new Color(jacket) : (m.material as MeshStandardMaterial).color); if (!shoe) skin(g, WEAR[part]!); all.push(g); });
        const g = mergeGeometries(all)!; for (const k of all) k.dispose(); return g;
    }
    body(jacket: string | null) { return this.once(`body${jacket ?? ''}`, () => this.clothes(false, jacket)); }
    shoe() { return this.once('shoe', () => this.clothes(true, null)); }
    dispose() { for (const g of this.made.values()) g.dispose(); this.made.clear(); }
}

export class RiderView {
    readonly root = new Group();
    private tilt = new Group(); private bike = new Group(); private frame = new Group(); private fork = new Group(); private crank = new Group(); private wheels: Mesh[] = []; private pedals: Mesh[] = []; private feet: Group[] = []; private body = new Group();
    private bones = NAMES.map(() => new Bone());
    private e = { crouch: 0.3, air: 0, bump: 0, bumpV: 0, steer: 0, hands: 0, lift: 0, down: 0, turn: 0, grind: 0, back: 0 }; private t = 0; private rollT = 0; private fell = { x: 0.8, s: 1 };
    /** over the rider's head, and where the wheels touch: in the world */
    readonly head = V(0, 1.7, 0);

    constructor(wear: Wardrobe, mat: ShaderMaterial, readonly look: Look = OWN) {
        const put = (f: (b: Build, paint: string) => void, into: Group) => { const m = new Mesh(wear.bike(f, f === frame || f === bars ? look.paint : ''), mat); m.frustumCulled = false; into.add(m); return m; };
        put(frame, this.frame); this.wheels.push(put(wheel, this.frame)); this.wheels[0]!.position.set(...REAR); put(cranks, this.crank); this.crank.position.copy(CRANK); this.frame.add(this.crank); for (const s of [1, -1]) { const p = put(pedal, this.crank); p.position.set(s * 0.128, 0, s * ARMLEN); this.pedals.push(p); }
        put(bars, this.fork); this.wheels.push(put(wheel, this.fork)); this.wheels[1]!.position.set(...AXLE); this.bike.add(this.frame, this.fork); this.tilt.add(this.bike, this.body); this.root.add(this.tilt); this.root.rotation.order = 'YXZ';
        for (const b of this.bones) { b.matrixAutoUpdate = false; this.body.add(b); } const bind = NAMES.map((n) => basis(new Matrix4(), B[n][0], B[n][1], FRONT).invert()), sk = new Skeleton(this.bones, bind);
        const s = new SkinnedMesh(wear.body(look.jacket), mat); s.frustumCulled = false; s.bind(sk, new Matrix4()); this.body.add(s);
        for (let i = 0; i < 2; i++) { const f = new Group(), m = new Mesh(wear.shoe(), mat); m.frustumCulled = false; f.add(m); this.body.add(f); this.feet.push(f); }
    }
    private pose(n: Name, a: Vector3, b: Vector3, front: Vector3) { const o = this.bones[NO[n]]!; basis(o.matrix, a, b, front); o.matrixWorldNeedsUpdate = true; }
    /** Turns `g` by `a` round the line through `at` along `axis`. */
    private about(g: Group, at: Vector3, axis: Vector3, a: number) { g.quaternion.setFromAxisAngle(axis, a); g.position.copy(at).sub(P1.copy(at).applyQuaternion(g.quaternion)); }

    /** The jolt of a landing, 0..1. */
    jolt(k: number) { this.e.bumpV += 7 * k; }

    update(r: Rider, inp: Input, dt: number) {
        const e = this.e, k = (s: number) => 1 - Math.exp(-s * dt), v = speedOf(r), down = r.down > 0, air = r.air && !down && r.airT > 0.05; this.t += dt; if (!r.air) this.rollT += (r.v * dt) / WHEEL; else this.rollT += (6 * dt) / WHEEL;
        if (down && e.down < 0.01) this.fell = { x: 0.55 + Math.random() * 0.5, s: Math.random() < 0.5 ? 1 : -1 };
        e.down = down ? Math.min(1, e.down + dt * 3) : 0; e.air += ((air ? 1 : 0) - e.air) * k(9); e.grind += ((r.rail >= 0 ? 1 : 0) - e.grind) * k(12); e.steer += (inp.steer - e.steer) * k(9); const pedalling = !r.air && r.rail < 0 && inp.lean > 0.15 && r.charge < 0.1;
        const want = air ? 0.62 + 0.2 * Math.min(1, Math.abs(r.flipV) / 5) : 0.30 + 0.62 * r.charge + 0.14 * Math.min(1, v / 14) + 0.2 * e.grind + (inp.lean < -0.3 ? 0.14 : 0); e.crouch += (want - e.crouch) * k(air ? 7 : 12); e.bumpV += (-e.bump * 160 - e.bumpV * 17) * dt; e.bump += e.bumpV * dt; e.back += ((inp.lean < -0.3 && !r.air ? 1 : 0) - e.back) * k(8);
        const hands = r.trick === 'hands' ? soft(Math.min(1, r.trickT < 0.5 ? r.trickT * 2 : (1 - r.trickT) * 2)) : 0; e.hands = hands; const whip = r.trick === 'whip' ? soft(Math.min(1, r.trickT)) * Math.PI * 2 : 0, spin = r.trick === 'bar' ? soft(Math.min(1, r.trickT)) * Math.PI * 2 : 0, off = Math.sin(Math.min(1, r.trickT) * Math.PI);

        // --- where it all is
        this.root.position.set(r.x, r.y, r.z); this.root.rotation.set(0, r.yaw - r.about, 0); const mid = 0.72; Q.setFromAxisAngle(ZA, -r.lean); Q.multiply(Q2.setFromAxisAngle(XA, -r.pitch)); this.tilt.quaternion.copy(Q); this.tilt.position.set(0, 0, 0);
        if (r.flip && !down) { Q2.setFromAxisAngle(XA, r.flip); P2.set(0, mid, 0).applyQuaternion(Q); this.tilt.quaternion.copy(Q.multiply(Q2)); this.tilt.position.copy(P2).sub(P3.set(0, mid, 0).applyQuaternion(Q)); }
        if (down) this.tilt.quaternion.setFromAxisAngle(XA, 0);
        // --- the bike
        const steer = -e.steer * 0.42 * Math.min(1, 3 / (1 + v * 0.35)) * (1 - e.air) + r.about * 0.15; this.about(this.fork, HEAD, STEER, steer + spin); this.about(this.frame, HEAD, STEER, whip); for (const w of this.wheels) w.rotation.x = this.rollT;
        const level = Math.round(r.pedal / Math.PI) * Math.PI; if (!pedalling) r.pedal += (level - r.pedal) * k(7); this.crank.rotation.x = r.pedal; for (const p of this.pedals) p.rotation.x = -r.pedal;
        const d = soft(e.down), f = this.fell; if (down) { const gone = Math.min(1, (1.7 - r.down) * 1.1); this.bike.position.set(f.s * f.x * gone, 0.10 + 0.55 * Math.sin(gone * Math.PI), 0.9 * gone); this.bike.quaternion.setFromAxisAngle(YA, f.s * gone * 2.4).multiply(Q2.setFromAxisAngle(ZA, f.s * 1.42 * Math.min(1, gone * 1.4))).multiply(Q2.setFromAxisAngle(XA, -Math.sin(gone * Math.PI) * 0.9)); } else { this.bike.position.set(0, 0, 0); this.bike.quaternion.identity(); const rock = pedalling ? Math.sin(r.pedal) * 0.10 * Math.min(1, v / 3) : 0; this.bike.quaternion.setFromAxisAngle(ZA, rock); }
        this.bike.updateMatrix(); this.fork.updateMatrix(); this.crank.updateMatrix(); this.frame.updateMatrix();

        // --- the body, in the bike's space
        const J = this.j, c = Math.min(1, Math.max(0, e.crouch + e.bump)); J.foot[0]!.set(0.128, 0.022, ARMLEN); J.foot[1]!.set(-0.128, 0.022, -ARMLEN);
        for (const i of [0, 1] as const) { const s = i ? -1 : 1, a = r.pedal; J.foot[i].set(s * 0.128, s * -Math.sin(a) * ARMLEN + CRANK.y, s * Math.cos(a) * ARMLEN + CRANK.z).applyMatrix4(this.bike.matrix); if (whip) { J.foot[i].y += off * 0.17; J.foot[i].x += s * 0.03 * off; } }
        const hipY = mix(0.98, 0.70, c) - 0.03 * e.grind, hipZ = -0.17 - 0.16 * c - 0.12 * e.back - 0.06 * e.air; J.hip.set(pedalling ? Math.sin(r.pedal) * 0.03 : 0, hipY + off * (whip ? 0.08 : 0), hipZ);
        const pitch = mix(0.62, 0.98, c) - 0.45 * hands - 0.12 * e.back; J.u.set(-e.steer * 0.12, Math.cos(pitch), Math.sin(pitch)).normalize(); J.low.set(0, Math.cos(pitch * 0.55), Math.sin(pitch * 0.55)); J.front.set(0, -Math.sin(pitch), Math.cos(pitch));
        if (down) { // thrown off: rolled up in the air, flat on the back when it is over
            const gone = Math.min(1, (1.7 - r.down) * 1.25), W = (i: number, s: number) => Math.sin(this.t * s + i * 2.1) * (1 - gone); J.hip.set(0, mix(hipY, 0.14, gone), hipZ); J.u.set(0.1 * W(1, 6), mix(Math.cos(pitch), 0.10, gone), mix(Math.sin(pitch), -0.99, gone)).normalize(); J.low.copy(J.u); J.front.set(0, mix(0.1, 1, gone), mix(1, 0.1, gone)).normalize(); for (const i of [0, 1] as const) { const s = i ? -1 : 1; J.foot[i].lerp(P4.set(s * 0.26 + W(i, 7) * 0.2, 0.08 + Math.abs(W(i + 3, 8)) * 0.5, hipZ + 0.72 - i * 0.14), d); }
        }
        J.waist.copy(J.hip).addScaledVector(J.low, 0.13); J.ribs.copy(J.waist).addScaledVector(P4.copy(J.low).lerp(J.u, 0.6).normalize(), 0.18); J.neck.copy(J.ribs).addScaledVector(J.u, 0.255);
        const look = J.look.set(-e.steer * 0.35 - (r.air ? Math.max(-0.6, Math.min(0.6, -r.spinV * 0.1)) : 0), down ? 0.9 : -0.16 - 0.25 * e.air, 1).normalize(); J.crown.copy(J.neck).addScaledVector(P4.set(0, 1, 0.15).addScaledVector(J.u, 0.45).normalize(), 0.30); if (down) J.crown.copy(J.neck).addScaledVector(J.u, 0.3);
        const hf = P5.set(0, 0.15, 1).normalize(); if (down) hf.copy(J.front); this.pose('hips', J.hip, J.waist, hf); this.pose('spine', J.waist, J.ribs, J.front); this.pose('chest', J.ribs, J.neck, J.front); this.pose('head', J.neck, J.crown, look);
        // --- the legs: knees forward and a little out, more when the frame passes
        for (const i of [0, 1] as const) {
            const s = i ? -1 : 1, t = J.foot[i], foot = this.feet[i]!; P2.copy(t); foot.position.copy(t); foot.position.y += 0.009; foot.position.z += -0.005; const a = P3.copy(J.hip); a.x += s * 0.095; const pole = P4.set(s * (0.30 + 0.5 * (whip ? off : 0)), 0.35, 1), ank = P2; ank.y += 0.115; ank.z -= 0.005;
            const knee = bend(a, ank, THIGH, SHIN, pole, J.knee[i]); this.pose(i ? 'thighR' : 'thighL', a, knee, pole); this.pose(i ? 'shinR' : 'shinL', knee, ank, pole); foot.rotation.set(down ? -1.1 * d : 0.10 * (1 - e.air) + 0.06, s * 0.10, 0);
        }
        // --- the arms: on the grips, over them while the bars go round, out to the sides without hands
        for (const i of [0, 1] as const) {
            const s = i ? -1 : 1, sh = P2.copy(J.ribs).addScaledVector(J.u, 0.185); sh.x += s * 0.18; const h = J.hand[i]; P3.copy(GRIP); P3.x *= s; P3.y += 0.03; P3.z -= 0.045;
            if (spin) h.copy(P3).lerp(P4.set(s * 0.44, 1.10, 0.20), Math.min(1, off * 1.5)).applyMatrix4(this.bike.matrix); else h.copy(P3).applyMatrix4(this.fork.matrix).applyMatrix4(this.bike.matrix);
            h.addScaledVector(P4.subVectors(h, sh).normalize(), -0.088); // (the wrist; the fist goes round the grip)
            if (hands) h.lerp(P4.copy(sh).addScaledVector(J.u, 0.16).add(P1.set(s * 0.56, 0.05, -0.12)), hands); if (down) h.lerp(P4.copy(sh).add(P1.set(s * 0.5, 0.05 + 0.3 * Math.abs(Math.sin(this.t * 7 + i)) * (1 - d), -0.1)), d);
            const pole = P4.set(s * 0.95, 0.10, -0.55), mid2 = bend(sh, h, ARM, FORE, pole, J.elbow[i]), fr = P1.copy(pole).negate(); this.pose(i ? 'armR' : 'armL', sh, mid2, fr); this.pose(i ? 'foreR' : 'foreL', mid2, h, fr); const dir = P3.subVectors(h, mid2).normalize(); this.pose(i ? 'handR' : 'handL', h, P5.copy(h).addScaledVector(dir, 0.1), P4.set(0, 0.3, 1).normalize());
        }
        this.root.updateMatrixWorld(true); this.head.copy(J.crown).applyMatrix4(this.body.matrixWorld); void M4;
    }
    private j = { hip: V(0, 0, 0), waist: V(0, 0, 0), ribs: V(0, 0, 0), neck: V(0, 0, 0), crown: V(0, 0, 0), u: V(0, 0, 0), low: V(0, 0, 0), front: V(0, 0, 0), look: V(0, 0, 0), foot: [V(0, 0, 0), V(0, 0, 0)] as [Vector3, Vector3], knee: [V(0, 0, 0), V(0, 0, 0)] as [Vector3, Vector3], hand: [V(0, 0, 0), V(0, 0, 0)] as [Vector3, Vector3], elbow: [V(0, 0, 0), V(0, 0, 0)] as [Vector3, Vector3] };
}
