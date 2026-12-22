// The animals drawn (beasts.ts says where they are and what they do): each made of a few parts, hung on
// its joints and swung by its stride, all of a kind in one draw a part.
import { Euler, Group, type BufferGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type MeshStandardMaterial, type PerspectiveCamera } from 'three';
import { legSwing } from '../../wildlife/gait.ts';
import type { Beast } from '../beasts.ts';
import type { World } from '../features.ts';
import { surface } from '../terrain.ts';
import { coarse } from './coarse.ts';
import { asMade } from './things.ts';

/** Joints (the models look along +x, y up): neck, legs fore left, fore right, hind left, hind right; how long the thigh is. */
type V = [number, number, number];
const BUILD: Record<Beast['kind'], { body: string[]; head: string[]; upper: string[]; lower: string[]; neck: V; hips: V[]; knee: number }> = {
    ren: { body: ['renBody', 'renPale'], head: ['renNeck', 'renHead', 'renAntler'], upper: ['renUpper'], lower: ['renLower'], neck: [0.55, 1, 0], hips: [[0.5, 0.93, -0.12], [0.5, 0.93, 0.12], [-0.55, 0.9, -0.12], [-0.55, 0.9, 0.12]], knee: 0.42 },
    bear: { body: ['bearBody'], head: ['bearHead', 'bearSnout', 'bearDark'], upper: ['bearUpper'], lower: ['bearLower', 'bearClaws'], neck: [0.78, 0.93, 0], hips: [[0.46, 0.72, -0.2], [0.46, 0.72, 0.2], [-0.66, 0.7, -0.22], [-0.66, 0.7, 0.22]], knee: 0.37 },
};
const FAR = 650;

export function makeBeastView(w: World, models: Group, all: readonly Beast[], /** from how far off they are drawn in few triangles, without a shadow (m; 0: never) */ plain = 0) {
    const root = new Group(), made: { dispose(): void }[] = [], parts = new Map<string, InstancedMesh>(), noShade: InstancedMesh[] = [], view = new Matrix4();
    for (const kind of ['ren', 'bear'] as const) {
        const n = all.filter((b) => b.kind === kind).length, B = BUILD[kind];
        for (const [names, each] of [[B.body, 1], [B.head, 1], [B.upper, 4], [B.lower, 4]] as const) for (const name of names) {
            const o = models.getObjectByName(name) as Mesh, mat = asMade(o.material as MeshStandardMaterial, { kind: /Dark|Claws|Antler/.test(name) ? 0 : 3, color: (o.material as MeshStandardMaterial).color.clone().multiplyScalar(/Dark|Claws|Pale|Neck/.test(name) ? 1 : name.startsWith('ren') ? 1.45 : 1.9) }), hang = (key: string, g: BufferGeometry) => { const m = new InstancedMesh(g, mat, n * each); m.frustumCulled = false; m.count = 0; root.add(m); parts.set(key, m); made.push(m); return m; };
            hang(name, o.geometry); made.push(mat);
            // (thin parts, legs and antlers, would fall to bits: they stay as they are)
            if (plain) { const thin = each > 1 || /Antler|Claws/.test(name), g = thin ? o.geometry : coarse(o.geometry, 0.11); if (!thin) made.push(g); noShade.push(hang(`${name}~`, g)); }
        }
    }
    const A = new Matrix4(), J = new Matrix4(), K = new Matrix4(), L = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), G = [0, 0, 0], ease = new Map<Beast, { pitch: number; rear: number; low: number; head: number }>();
    const hang = (from: Matrix4, to: Matrix4, x: number, y: number, z: number, turn: number) => to.multiplyMatrices(from, K.makeRotationZ(turn).setPosition(x, y, z));
    let far = false; const put = (names: string[], m: Matrix4) => { for (const n of names) { const q = parts.get(far ? `${n}~` : n)!; q.setMatrixAt(q.count++, m); } };
    return {
        root, noShade,
        /** `lag`: seconds since they were last moved. */
        update(all: readonly Beast[], cam: PerspectiveCamera, t: number, dt: number, lag: number) {
            const eye = cam.position, v = view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements; for (const m of parts.values()) m.count = 0;
            for (const b of all) {
                const x = b.x + Math.sin(b.yaw) * b.v * lag, z = b.z + Math.cos(b.yaw) * b.v * lag;
                const d = Math.hypot(x - eye.x, z - eye.z); if (d > FAR) continue;
                // out of sight, and too far off to throw a shadow into it
                if (d > 40) { const w = v[3]! * x + v[7]! * b.y + v[11]! * z + v[15]!; if (w < -4 || Math.abs(v[0]! * x + v[4]! * b.y + v[8]! * z + v[12]!) > w * 1.05 + 8) continue; }
                far = plain > 0 && d > plain;
                const o = BUILD[b.kind], bear = b.kind === 'bear', run = Math.min(1, b.v / 9), ph = b.stride * Math.PI * 2;
                let e = ease.get(b); if (!e) ease.set(b, (e = { pitch: 0, rear: 0, low: b.mode === 'sleep' ? 1 : 0, head: 0 }));
                surface(w.field.h, x, z, G);
                const k = 1 - Math.exp(-dt * 7), own = (b.homeX * 7.3 + b.size * 31) % 6.28, up = Math.sin(t * 0.33 + own) > 0.35;
                e.pitch += (Math.atan(G[1]! * Math.sin(b.yaw) + G[2]! * Math.cos(b.yaw)) * 0.85 - e.pitch) * k;
                e.rear += ((b.mode === 'roar' && b.t > 0.12 ? 1 : 0) - e.rear) * k; e.low += ((b.mode === 'sleep' ? 1 : 0) - e.low) * k * 0.7;
                const want = b.mode === 'sleep' ? -0.55 : b.mode === 'graze' && b.v < 0.2 && !up ? -1.15 : b.mode === 'chase' ? 0.12 : b.mode === 'roar' ? -0.35 + 0.18 * Math.sin(t * 21) : b.mode === 'rest' ? 0.12 * Math.sin(t * 0.8) : 0.05;
                e.head += (want - e.head) * k * (b.mode === 'graze' ? 0.4 : 1);
                // a gallop rocks: up in front as the hind legs come under
                const rock = run * Math.sin(ph + 0.6) * (bear ? 0.13 : 0.085), bob = run * (0.5 + 0.5 * Math.sin(ph * 1 + 2.2)) * (bear ? 0.13 : 0.16), rear = e.rear * 1.02;
                A.compose(P.set(x, G[0]! + (bob - e.low * (bear ? 0.40 : 0)) * b.size, z), Q.setFromEuler(E.set(0, b.yaw - Math.PI / 2, 0)), S.setScalar(b.size));
                A.multiply(K.makeRotationZ(e.pitch));
                // rearing up it turns about its hind feet
                const hip = o.hips[2]!; A.multiply(K.makeTranslation(hip[0], hip[1], 0)).multiply(K.makeRotationZ(rock + rear)).multiply(K.makeTranslation(-hip[0], -hip[1], 0));
                put(o.body, A);
                hang(A, J, o.neck[0], o.neck[1], o.neck[2], e.head - rock * 0.9 - rear * 0.75); put(o.head, J);
                const amp = b.v > 0.05 ? 0.22 + 0.62 * run : 0, gallop = b.v > 4;
                for (let i = 0; i < 4; i++) {
                    const h = o.hips[i]!, hind = i > 1, s = legSwing(i, ph, amp, gallop), lift = amp ? Math.max(0, legSwing(i, ph + Math.PI / 2, 1, gallop)) * amp : 0;
                    // (folded under it when it lies; standing up, the hind legs stay under it and the fore paws hang)
                    const u = s * (1 - e.low) + e.low * (hind ? 0.9 : 1.25) + (hind ? -rear : 0.45 * e.rear), l = -(hind ? 0.9 : 1.35) * lift * (1 - e.low) - e.low * 1.75 - (hind ? 0 : 0.7 * e.rear);
                    hang(A, J, h[0], h[1], h[2], u); put(o.upper, J); hang(J, L, 0, -o.knee, 0, l); put(o.lower, L);
                }
            }
            for (const m of parts.values()) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
        },
        dispose() { for (const m of made) m.dispose(); },
    };
}
