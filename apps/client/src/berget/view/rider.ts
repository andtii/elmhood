// The rider: the clothes and the gear from models/ (Sculta), on a skeleton posed here from how one rides:
// the edges' tilt, the legs' bend, the hands' place, the grab. The feet stay in the bindings and the
// joints are worked out from there, so the legs take up the bumps and the body leans against the turn.
// It is given a Rider (sim.ts) and nothing else, so other people's riders are drawn the same way.
import { Bone, BufferAttribute, Group, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three';
import { along, steepAt } from '../rails.ts';
import { ground, type World } from '../features.ts';
import { speedOf, type Gear, type Input, type Rider } from '../sim.ts';
import { asMade } from './things.ts';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
// ---- the joints as the clothes were made (models/src/rider.sculta, y up, facing +z; the left is +x)
const B = {
    hips: [V(0, 0.93, 0), V(0, 1.06, 0)], spine: [V(0, 1.06, 0), V(0, 1.24, 0)], chest: [V(0, 1.24, 0), V(0, 1.49, 0)], head: [V(0, 1.50, 0), V(0, 1.80, 0)],
    armL: [V(0.180, 1.425, 0), V(0.354, 1.218, 0)], foreL: [V(0.354, 1.218, 0), V(0.521, 1.019, 0)], handL: [V(0.521, 1.019, 0), V(0.62, 0.90, 0)],
    armR: [V(-0.180, 1.425, 0), V(-0.354, 1.218, 0)], foreR: [V(-0.354, 1.218, 0), V(-0.521, 1.019, 0)], handR: [V(-0.521, 1.019, 0), V(-0.62, 0.90, 0)],
    thighL: [V(0.095, 0.92, 0), V(0.111, 0.51, 0.008)], shinL: [V(0.111, 0.51, 0.008), V(0.118, 0.10, -0.01)],
    thighR: [V(-0.095, 0.92, 0), V(-0.111, 0.51, 0.008)], shinR: [V(-0.111, 0.51, 0.008), V(-0.118, 0.10, -0.01)],
} satisfies Record<string, [Vector3, Vector3]>;
type Name = keyof typeof B;
const NAMES = Object.keys(B) as Name[], NO = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Name, number>;
const THIGH = B.thighL[0].distanceTo(B.thighL[1]), SHIN = B.shinL[0].distanceTo(B.shinL[1]), ARM = B.armL[0].distanceTo(B.armL[1]), FORE = B.foreL[0].distanceTo(B.foreL[1]);
/** Which bones a piece of clothing hangs on, and how far each reaches (m). */
const WEAR: Record<string, Partial<Record<Name, number>>> = {
    jacket: { hips: 0.17, spine: 0.17, chest: 0.17, armL: 0.075, foreL: 0.065, armR: 0.075, foreR: 0.065, head: 0.03 },
    pants: { hips: 0.15, thighL: 0.10, shinL: 0.095, thighR: 0.10, shinR: 0.095 },
    gloves: { handL: 0.05, handR: 0.05 }, helmet: { head: 1 }, goggles: { head: 1 }, lens: { head: 1 }, strap: { head: 1 }, skin: { head: 1 },
    buff: { head: 0.12, chest: 0.05 }, pack: { hips: 0.17, spine: 0.17, chest: 0.17 }, trim: { hips: 0.17, spine: 0.17, chest: 0.17, foreL: 0.06, foreR: 0.06, handL: 0.01, handR: 0.01 },
};

function basis(out: Matrix4, from: Vector3, to: Vector3, front: Vector3): Matrix4 {
    const y = Y.subVectors(to, from).normalize(), x = X.crossVectors(y, front);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
    return out.makeBasis(x, y, Z.crossVectors(x, y)).setPosition(from);
}
const X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), FRONT = V(0, 0, 1);

/** Weights by how near each bone is; a leg's cloth never follows the other leg. */
export function skin(g: BufferGeometry, wear: Partial<Record<Name, number>>) {
    const p = g.getAttribute('position'), n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = V(0, 0, 0), d = V(0, 0, 0), e = V(0, 0, 0);
    const bones = Object.entries(wear) as [Name, number][];
    for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i);
        const l: [number, number][] = [];
        for (const [name, r] of bones) {
            const side = name.endsWith('L') ? 1 : name.endsWith('R') ? -1 : 0;
            if (side && side * v.x < 0.015) continue;
            const [a, b] = B[name]; d.subVectors(b, a); const t = Math.min(1, Math.max(0, e.subVectors(v, a).dot(d) / d.lengthSq()));
            const q = e.copy(a).addScaledVector(d, t).distanceTo(v) / r;
            l.push([NO[name], 1 / (1e-4 + q * q * q * q * q)]);
        }
        l.sort((a, b) => b[1] - a[1]); let s = 0;
        for (let k = 0; k < Math.min(4, l.length); k++) s += l[k]![1];
        for (let k = 0; k < Math.min(4, l.length); k++) { si[i * 4 + k] = l[k]![0]; sw[i * 4 + k] = l[k]![1] / s; }
    }
    g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
}

/** The middle joint of a limb from a to b with bones l1 and l2, bent towards `pole`; b is pulled in when out of reach. */
function bend(a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3, out: Vector3): Vector3 {
    const d = V(0, 0, 0).subVectors(b, a); let l = d.length(); d.divideScalar(l || 1);
    if (l > (l1 + l2) * 0.995) { l = (l1 + l2) * 0.995; b.copy(a).addScaledVector(d, l); }
    const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return out.copy(a).addScaledVector(d, x).addScaledVector(p, h);
}

/** The pieces of the gear that move by themselves, and what each is made of. */
const BITS = ['skiL', 'skiR', 'board', 'bootL', 'bootR', 'poleL', 'poleR'] as const;
type Bit = (typeof BITS)[number];
const OF_GEAR: Record<Gear, Partial<Record<Bit, string[]>>> = {
    ski: { skiL: ['skiL', 'binding'], skiR: ['skiL', 'binding'], bootL: ['bootSki', 'buckle'], bootR: ['bootSki', 'buckle'], poleL: ['pole', 'grip'], poleR: ['pole', 'grip'] },
    board: { board: ['board'], bootL: ['bootBoard', 'bindBoard'], bootR: ['bootBoard', 'bindBoard'] },
};
const CLOTH = ['jacket', 'pants', 'buff', 'pack', 'gloves'];
/** Clothes and gear in one, near and coarse, on the body's bones and then the gear's (`hang`). */
export type Whole = Record<Gear, BufferGeometry[]> & { mat: ShaderMaterial };

/** The clothes, piece by piece, where they were made. */
export function clothes(from: Group) {
    const out: { part: string; g: BufferGeometry; wear: Partial<Record<Name, number>>; mat: MeshStandardMaterial }[] = [];
    from.traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        const part = m.name || m.parent!.name, wear = WEAR[part] ?? WEAR[m.parent!.name]; if (!wear) return;
        const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
        // the pack's straps lie inside the jacket but for a speck here and there: left out (they reach round to the front of it)
        if (part === 'pack') { const p = g.getAttribute('position'), ix = Array.from(g.index!.array), keep: number[] = []; for (let i = 0; i < ix.length; i += 3) if (Math.max(p.getZ(ix[i]!), p.getZ(ix[i + 1]!), p.getZ(ix[i + 2]!)) < -0.112) keep.push(ix[i]!, ix[i + 1]!, ix[i + 2]!); g.setIndex(keep); }
        out.push({ part, g, wear, mat: m.material as MeshStandardMaterial });
    });
    return out;
}
/** The gear, piece by piece, each in the space of the bit it is of. */
export function gearPieces(from: Group, gear: Gear) {
    const out: { bit: Bit; g: BufferGeometry; mat: MeshStandardMaterial }[] = [];
    for (const [bit, names] of Object.entries(OF_GEAR[gear]) as [Bit, string[]][]) for (const n of names) {
        const o = from.getObjectByName(n); if (!o) continue;
        const c = o.clone(true); c.updateMatrixWorld(true); c.traverse((k) => { const m = k as Mesh; if (m.isMesh) { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); out.push({ bit, g, mat: m.material as MeshStandardMaterial }); } });
    }
    return out;
}
/** Stiff on a bit's own bone. */
export function hang(g: BufferGeometry, bit: Bit) {
    const n = g.getAttribute('position').count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = NAMES.length + BITS.indexOf(bit); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
}

const mixN = (a: number, b: number, t: number) => a + (b - a) * t;

export class RiderView {
    readonly root = new Group();
    private body = new Group();
    private bones = NAMES.map(() => new Bone());
    private bind = NAMES.map((n) => basis(new Matrix4(), B[n][0], B[n][1], FRONT));
    private gear: Gear | null = null;
    private bits: Partial<Record<Bit, Object3D>> = {};
    private made: Mesh[] = [];
    private gears: Group;
    /** so far off that the coarse one does (a whole one's) */
    far = false;
    // what is eased, so nothing jerks
    private e = { crouch: 0.3, edge: 0, skid: 0, lean: 0, air: 0, grab: 0, steer: 0, bump: 0, bumpV: 0, wob: 0, push: 0, spread: 0, tuckAir: 0, rail: 0, across: 0 };
    private grabbed = 1; private t = 0; private up = V(0, 1, 0); private wasLoad = 1; private q = new Quaternion();
    /** the edges on the snow, for the tracks and the spray: in the world */
    readonly foot = [V(0, 0, 0), V(0, 0, 0)];
    readonly head = V(0, 1.7, 0);

    /** `shade`: of another's clothes, in one see-through matter. `whole`: clothes and gear in one piece (others.ts). */
    constructor(worn: Group, gears: Group, private world: World, private shade?: { of: RiderView; mat: ShaderMaterial }, private whole?: Whole) {
        this.gears = gears; this.root.add(this.body);
        for (const b of this.bones) { b.matrixAutoUpdate = false; this.body.add(b); }
        if (whole) {
            // the gear hangs on bones of its own, after the body's
            const bits = BITS.map((n) => { const b = new Bone(); this.bits[n] = b; this.body.add(b); return b; }), sk = new Skeleton([...this.bones, ...bits], [...this.bind.map((m) => m.clone().invert()), ...bits.map(() => new Matrix4())]);
            for (const g of ['ski', 'board'] as const) for (const geo of whole[g]) { const s = new SkinnedMesh(geo, whole.mat); s.frustumCulled = false; s.bind(sk, new Matrix4()); this.body.add(s); this.made.push(s); }
            return;
        }
        const sk = new Skeleton(this.bones, this.bind.map((m) => m.clone().invert()));
        const wear1 = (g: BufferGeometry, mat: ShaderMaterial) => { const s = new SkinnedMesh(g, mat); s.frustumCulled = false; s.bind(sk, new Matrix4()); this.body.add(s); this.made.push(s); };
        if (shade) { for (const m of shade.of.worn) wear1(m.geometry, shade.mat); return; }
        for (const p of clothes(worn)) { skin(p.g, p.wear); wear1(p.g, asMade(p.mat, { kind: CLOTH.includes(p.part) ? 3 : 0 })); }
    }

    private get worn() { return this.made.filter((m) => (m as SkinnedMesh).isSkinnedMesh); }

    setGear(gear: Gear) {
        if (this.whole) { this.gear = gear; this.made.forEach((m, i) => { m.visible = i === (gear === 'ski' ? 0 : 2) + (this.far ? 1 : 0); }); return; }
        if (gear === this.gear) return;
        this.gear = gear;
        for (const b of Object.values(this.bits)) b?.removeFromParent();
        this.bits = {};
        for (const [bit, names] of Object.entries(OF_GEAR[gear]) as [Bit, string[]][]) {
            const g = new Group();
            for (const n of names) { const o = this.gears.getObjectByName(n); if (o) { const c = o.clone(true); c.traverse((k) => { const m = k as Mesh; if (m.isMesh) { m.material = this.shade?.mat ?? asMade(m.material as MeshStandardMaterial); m.frustumCulled = false; this.made.push(m); } }); g.add(c); } }
            this.body.add(g); this.bits[bit] = g;
        }
    }

    /** Puts everything where the rider is. */
    update(r: Rider, inp: Input, dt: number) {
        this.setGear(r.gear);
        const e = this.e, ski = r.gear === 'ski', v = speedOf(r), k = (s: number) => 1 - Math.exp(-s * dt); this.t += dt;
        // (on a rail one stands, as on the snow, but with the arms out and the feet apart when it runs across)
        const on = r.rail >= 0 ? this.world.rails[r.rail]! : null, air = r.air && !on, down = r.down > 0;
        e.rail += ((on ? 1 : 0) - e.rail) * k(9); e.across += ((on ? Math.abs(Math.sin(r.yaw - r.spin - on.yaw)) : 0) - e.across) * k(12);
        // the legs: bent more the faster one goes and the deeper the turn, straight in a big jump, taking up the bumps
        const want = down ? 0.55 : air ? (r.grab ? 0.95 : 0.42 + 0.12 * Math.min(1, r.airT)) : 0.26 + 0.18 * Math.min(1, v / 18) + 0.24 * Math.abs(r.edge) + 0.5 * r.charge + (inp.lean > 0.25 ? 0.42 : 0) + 0.16 * Math.abs(r.skid) + (on ? 0.12 : 0);
        e.crouch += (Math.min(1, want) - e.crouch) * k(air ? 9 : 11);
        e.bumpV += ((-e.bump * 150) - e.bumpV * 17 + Math.max(-30, Math.min(30, (r.load - this.wasLoad) * 34))) * dt; e.bump += e.bumpV * dt; this.wasLoad = r.load;
        e.edge += ((air ? 0 : r.edge) - e.edge) * k(26); e.skid += (r.skid - e.skid) * k(12); e.lean += ((inp.lean > 0.25 && !air ? 1 : 0) - e.lean) * k(7);
        e.air += ((air ? 1 : 0) - e.air) * k(8); e.grab += ((r.grab && air ? 1 : 0) - e.grab) * k(11); if (r.grab) this.grabbed = r.grab;
        e.steer += (inp.steer - e.steer) * k(6);
        e.push += ((ski && !air && v < 4 && inp.lean > 0.25 ? 1 : 0) - e.push) * k(6);

        // --- the whole of it: on the snow, along it; in the air it turns about its middle
        const g = ground(this.world, r.x, r.z, G), n = N0.set(-g[1]!, 1, -g[2]!).normalize();
        if (on) { const m = steepAt(on, along(on, r.x, r.z)); n.set(-m * Math.sin(on.yaw), 1, -m * Math.cos(on.yaw)).normalize(); }
        if (air) n.set(0, 1, 0).lerp(N1.set(0, 0, 0).copy(this.up), 0.6).normalize();
        this.up.lerp(n, k(air ? 1.5 : 18)).normalize();
        const yaw = r.yaw - r.spin + (ski ? 1 : 1) * e.skid * 1.15;
        const f = F.set(Math.sin(yaw), 0, Math.cos(yaw)); f.addScaledVector(this.up, -f.dot(this.up)).normalize();
        const m = M.makeBasis(S.crossVectors(this.up, f).normalize(), this.up, f);
        this.root.position.set(r.x, r.y, r.z); this.root.quaternion.setFromRotationMatrix(m);
        // a flip about the hips: over the ski tips, or on a board over the nose
        this.body.position.set(0, 0, 0); this.body.quaternion.identity();
        if (r.flip || down) {
            const mid = down ? 0.35 : 0.75, q = this.q.setFromAxisAngle(XA, r.flip); if (down) q.multiply(Q2.setFromAxisAngle(ZA, Math.sin(this.t * 3 + r.x) * 0.7));
            this.body.quaternion.copy(q); this.body.position.set(0, mid, 0).sub(P1.set(0, mid + (down ? 0.25 : 0), 0).applyQuaternion(q));
        }

        // --- the feet, in the rider's own space (x to the left, z ahead)
        const roll = e.edge - e.skid * 0.42 * (1 - e.air), cr = Math.cos(roll), sr = Math.sin(roll), J = this.j;
        const up2 = (x: number, y: number, z: number, o: Vector3) => o.set(x * cr - y * sr, x * sr + y * cr, z);
        const c = Math.min(1, Math.max(0, e.crouch + e.bump)), H = mixN(0.90, 0.50, c);
        const wild = down ? 1 : 0, W = (i: number, s: number) => wild * Math.sin(this.t * s + i * 2.1) * 0.28;
        if (ski) {
            const st = 0.125 + 0.05 * Math.abs(roll) + 0.04 * e.lean + 0.03 * e.air + 0.11 * e.across - 0.03 * e.rail, fore = 0.10 * Math.sin(roll);
            for (const s of [1, -1] as const) {
                const L = s > 0, foot = L ? this.bits.skiL! : this.bits.skiR!, boot = L ? this.bits.bootL! : this.bits.bootR!;
                // the inner ski a little ahead; in the air they part a little
                const z = -s * fore + s * 0.12 * e.air * (1 - e.grab), x = s * st + W(s, 7) * 0.5, y = e.air * 0.03 + Math.max(0, W(s + 1, 6)) * 0.5;
                foot.position.set(x, y, z); foot.rotation.set(-0.10 * e.air + W(s, 5), s * -0.02 + W(s, 4), roll + W(s, 6), 'YXZ');
                boot.position.set(x - sr * 0.022, y + cr * 0.022, z); boot.quaternion.copy(foot.quaternion);
                (L ? J.ankleL : J.ankleR).set(0, 0.125, -0.012).applyQuaternion(foot.quaternion).add(foot.position);
            }
        } else {
            const b = this.bits.board!, tweak = e.grab * (this.grabbed === 3 ? 0.55 : this.grabbed === 1 ? -0.2 : 0);
            b.position.set(0, 0, 0); b.rotation.set(-0.05 * e.air + W(1, 5), W(2, 4), roll + tweak, 'YXZ');
            for (const s of [1, -1] as const) {
                // the left foot leads; the toes point to the right, turned out a little
                const boot = s > 0 ? this.bits.bootL! : this.bits.bootR!;
                boot.position.set(0, 0.022, s * 0.255).applyQuaternion(b.quaternion);
                boot.quaternion.copy(b.quaternion).multiply(Q2.setFromAxisAngle(YA, -Math.PI / 2 + s * 0.20));
                (s > 0 ? J.ankleL : J.ankleR).set(0, 0.125, -0.012).applyQuaternion(boot.quaternion).add(boot.position);
            }
        }

        // --- the hips over the feet, into the turn; the body stands up against it and looks down the way
        const facing = ski ? e.skid * -0.85 + roll * -0.18 + W(4, 3) : -Math.PI / 2 + 0.42 + e.steer * -0.12 + e.air * e.steer * -0.3; // (a board: sideways, opened towards the nose)
        const ff = J.front.set(Math.sin(facing), 0, Math.cos(facing)), side = J.side.set(ff.z, 0, -ff.x);
        const hipLean = roll * (ski ? 0.92 : 0.88), back = 0.05 + 0.20 * c;
        up2(0, 0, 0, J.hip); J.hip.set(-Math.sin(hipLean) * H, Math.cos(hipLean) * H + 0.06, 0).addScaledVector(ff, -back + (ski ? 0.02 : 0.05));
        J.hip.x += (J.ankleL.x + J.ankleR.x) * 0.25; J.hip.z += -0.04 * e.lean;
        const bodyLean = roll * (ski ? 0.40 : 0.52), pitch = (ski ? 0.42 : 0.30) + 0.62 * c + 0.30 * e.lean - 0.18 * e.air * (1 - e.grab) + e.push * 0.15 * Math.sin(this.t * 5);
        // the spine: up, tipped forward and into the turn
        const u = J.u.set(-Math.sin(bodyLean), Math.cos(bodyLean), 0).multiplyScalar(Math.cos(pitch)).addScaledVector(ff, Math.sin(pitch)).normalize();
        const low = J.low.set(-Math.sin(hipLean) * 0.6, 1, 0).normalize().lerp(u, 0.55).normalize();
        J.waist.copy(J.hip).addScaledVector(low, 0.13); J.ribs.copy(J.waist).addScaledVector(P1.copy(low).lerp(u, 0.6).normalize(), 0.18); J.neck.copy(J.ribs).addScaledVector(u, 0.255);
        // the hips turn less than the shoulders; the head looks ahead
        const hf = J.hipFront.copy(ff); if (ski) hf.set(Math.sin(facing * 0.4), 0, Math.cos(facing * 0.4));
        const look = J.look.set(-Math.sin(e.steer * 0.35 + (ski ? e.skid * 1.0 : e.skid * 1.0)), -0.10, Math.cos(e.steer * 0.35)).normalize();
        J.crown.copy(J.neck).addScaledVector(P1.set(-Math.sin(bodyLean * 0.35), 1, 0).addScaledVector(look, 0.20 + 0.10 * c).normalize(), 0.30);
        if (down) { J.crown.x += W(6, 5) * 0.3; }
        this.pose('hips', J.hip, J.waist, hf); this.pose('spine', J.waist, J.ribs, ff); this.pose('chest', J.ribs, J.neck, ff); this.pose('head', J.neck, J.crown, look);

        // --- the legs: knees forward, over the feet
        for (const s of [1, -1] as const) {
            const L = s > 0, a = P2.copy(J.hip).addScaledVector(ski ? P1.set(hf.z, 0, -hf.x) : side, s * 0.095 * (ski ? 1 : 1)).addScaledVector(low, -0.01), t = L ? J.ankleL : J.ankleR;
            const pole = ski ? P3.set(s * 0.10 - sr * 0.5, 0.1, 1) : P3.set(-1, 0.1, s * 0.55);
            const knee = bend(a, t, THIGH, SHIN, pole, L ? J.kneeL : J.kneeR);
            this.pose(L ? 'thighL' : 'thighR', a, knee, pole); this.pose(L ? 'shinL' : 'shinR', knee, t, pole);
        }

        // --- the hands: forward and out, for balance; in a tuck before the face; on the edge in a grab
        for (const s of [1, -1] as const) {
            const L = s > 0, sh = P2.copy(J.ribs).addScaledVector(u, 0.185).addScaledVector(side, s * 0.18);
            const h = L ? J.handL : J.handR, inner = Math.max(0, -s * roll);
            if (ski) {
                h.copy(sh).addScaledVector(side, s * (0.20 + 0.14 * e.air)).addScaledVector(ff, 0.36 - 0.05 * inner).addScaledVector(u, -0.30 + 0.10 * inner + 0.10 * e.air + 0.05 * Math.sin(this.t * 1.7 + s));
                h.lerp(P1.copy(J.neck).addScaledVector(ff, 0.42).addScaledVector(side, s * 0.07).addScaledVector(u, -0.16), e.lean * (1 - e.push));
                if (e.push > 0.01) h.lerp(P1.copy(sh).addScaledVector(side, s * 0.14).addScaledVector(ff, 0.10 + 0.42 * Math.sin(this.t * 5)).addScaledVector(u, -0.36), e.push);
            } else {
                // along the board, the front hand low and ahead, the back one for balance
                h.copy(sh).addScaledVector(side, s * 0.30).addScaledVector(ff, 0.20 + 0.10 * Math.abs(roll)).addScaledVector(u, -0.33 + 0.16 * e.air + 0.12 * Math.max(0, roll * 0.5) + 0.04 * Math.sin(this.t * 1.9 + s * 2));
                h.lerp(P1.copy(sh).addScaledVector(side, s * 0.10).addScaledVector(ff, 0.26).addScaledVector(u, -0.36), e.lean);
            }
            if (e.rail > 0.01) h.addScaledVector(side, s * 0.20 * e.rail).addScaledVector(u, (0.24 + 0.05 * Math.sin(this.t * 5 + s)) * e.rail);
            const reach = this.grabPoint(s, P1);
            if (reach && e.grab > 0.01) h.lerp(reach, e.grab);
            if (down) h.addScaledVector(side, W(s + 7, 6) * 0.6).addScaledVector(u, W(s, 8) + 0.3);
            const elbow = P3.copy(side).multiplyScalar(s * 0.75).addScaledVector(u, -0.75).addScaledVector(ff, -0.45), mid = bend(sh, h, ARM, FORE, elbow, L ? J.elbowL : J.elbowR), front = P1.copy(elbow).negate();
            this.pose(L ? 'armL' : 'armR', sh, mid, front); this.pose(L ? 'foreL' : 'foreR', mid, h, front);
            const dir = P4.subVectors(h, mid).normalize();
            this.pose(L ? 'handL' : 'handR', h, P5.copy(h).addScaledVector(dir, 0.1), ff);
            if (ski) {
                // a pole hangs from the hand, back along the way when tucked
                const p = L ? this.bits.poleL! : this.bits.poleR!, d = P5.set(s * 0.16, -0.80 + 0.62 * e.lean * (1 - e.push), -0.52 - 0.55 * e.lean - 0.25 * e.air).addScaledVector(side, 0.10 * s * e.air).normalize();
                p.position.copy(h).addScaledVector(dir, 0.075); p.quaternion.setFromUnitVectors(DOWN, d);
            }
        }
        this.root.updateMatrixWorld(true);
        this.head.copy(J.crown).applyMatrix4(this.body.matrixWorld);
        if (ski) { this.foot[0]!.copy(this.bits.skiL!.position).applyMatrix4(this.body.matrixWorld); this.foot[1]!.copy(this.bits.skiR!.position).applyMatrix4(this.body.matrixWorld); }
        else { this.foot[0]!.set(0, 0, 0.3).applyMatrix4(this.body.matrixWorld); this.foot[1]!.set(0, 0, -0.3).applyMatrix4(this.body.matrixWorld); }
    }

    /** Where a hand holds in this grab, or null when it doesn't. */
    private grabPoint(s: 1 | -1, o: Vector3): Vector3 | null {
        const g = this.grabbed;
        if (this.gear === 'board') {
            const b = this.bits.board!; // toes to -x, the nose at +z; the left hand leads
            if (g === 1 && s < 0) o.set(-0.15, 0.03, -0.06); else if (g === 2 && s > 0) o.set(0.15, 0.03, 0.02); else if (g === 3 && s > 0) o.set(0.15, 0.03, 0.30); else if (g === 4 && s > 0) o.set(0, 0.12, 0.70); else return null;
            return o.applyQuaternion(b.quaternion).add(b.position);
        }
        const L = this.bits.skiL!, R = this.bits.skiR!;
        if (g === 1 && s > 0) return o.set(-0.07, 0.06, 0.30).applyQuaternion(R.quaternion).add(R.position);
        if (g === 2 && s < 0) return o.set(-0.09, 0.06, -0.02).applyQuaternion(R.quaternion).add(R.position);
        if (g === 3 && s > 0) return o.set(0.08, 0.06, -0.30).applyQuaternion(L.quaternion).add(L.position);
        if (g === 4 && s < 0) return o.set(-0.05, 0.08, -0.62).applyQuaternion(R.quaternion).add(R.position);
        return null;
    }

    private pose(n: Name, a: Vector3, b: Vector3, front: Vector3) {
        const o = this.bones[NO[n]]!; basis(o.matrix, a, b, front); o.matrixWorldNeedsUpdate = true;
    }
    private j = {
        ankleL: V(0, 0, 0), ankleR: V(0, 0, 0), hip: V(0, 0, 0), waist: V(0, 0, 0), ribs: V(0, 0, 0), neck: V(0, 0, 0), crown: V(0, 0, 0), kneeL: V(0, 0, 0), kneeR: V(0, 0, 0),
        elbowL: V(0, 0, 0), elbowR: V(0, 0, 0), handL: V(0, 0, 0), handR: V(0, 0, 0), u: V(0, 0, 0), low: V(0, 0, 0), front: V(0, 0, 0), side: V(0, 0, 0), hipFront: V(0, 0, 0), look: V(0, 0, 0),
    };
    dispose() { for (const m of this.made) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); } }
}
const G = [0, 0, 0], N0 = V(0, 0, 0), N1 = V(0, 0, 0), F = V(0, 0, 0), S = V(0, 0, 0), M = new Matrix4(), Q2 = new Quaternion(), XA = V(1, 0, 0), YA = V(0, 1, 0), ZA = V(0, 0, 1), DOWN = V(0, -1, 0);
const P1 = V(0, 0, 0), P2 = V(0, 0, 0), P3 = V(0, 0, 0), P4 = V(0, 0, 0), P5 = V(0, 0, 0);
