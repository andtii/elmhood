// A person's joints and bones for the games behind a portal: where they were in the clothes as they were made (the models'
// src/rider.sculta: an A-pose, y up, facing +z, the left is +x), how cloth hangs on them, and how a limb bends. Each game
// poses them in its own way (berget/view/rider.ts on skis, bmx/view/rider.ts on a bike).
import { BufferAttribute, Matrix4, Vector3, type BufferGeometry } from 'three';

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const B = {
    hips: [V(0, 0.93, 0), V(0, 1.06, 0)], spine: [V(0, 1.06, 0), V(0, 1.24, 0)], chest: [V(0, 1.24, 0), V(0, 1.49, 0)], head: [V(0, 1.50, 0), V(0, 1.80, 0)],
    armL: [V(0.180, 1.425, 0), V(0.354, 1.218, 0)], foreL: [V(0.354, 1.218, 0), V(0.521, 1.019, 0)], handL: [V(0.521, 1.019, 0), V(0.62, 0.90, 0)],
    armR: [V(-0.180, 1.425, 0), V(-0.354, 1.218, 0)], foreR: [V(-0.354, 1.218, 0), V(-0.521, 1.019, 0)], handR: [V(-0.521, 1.019, 0), V(-0.62, 0.90, 0)],
    thighL: [V(0.095, 0.92, 0), V(0.111, 0.51, 0.008)], shinL: [V(0.111, 0.51, 0.008), V(0.118, 0.10, -0.01)],
    thighR: [V(-0.095, 0.92, 0), V(-0.111, 0.51, 0.008)], shinR: [V(-0.111, 0.51, 0.008), V(-0.118, 0.10, -0.01)],
} satisfies Record<string, [Vector3, Vector3]>;
export type Name = keyof typeof B;
export const NAMES = Object.keys(B) as Name[], NO = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Name, number>;
export const THIGH = B.thighL[0].distanceTo(B.thighL[1]), SHIN = B.shinL[0].distanceTo(B.shinL[1]), ARM = B.armL[0].distanceTo(B.armL[1]), FORE = B.foreL[0].distanceTo(B.foreL[1]);
export function basis(out: Matrix4, from: Vector3, to: Vector3, front: Vector3): Matrix4 {
    const y = Y.subVectors(to, from).normalize(), x = X.crossVectors(y, front);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
    return out.makeBasis(x, y, Z.crossVectors(x, y)).setPosition(from);
}
const X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0);
export const FRONT = V(0, 0, 1);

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
export function bend(a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3, out: Vector3): Vector3 {
    const d = V(0, 0, 0).subVectors(b, a); let l = d.length(); d.divideScalar(l || 1);
    if (l > (l1 + l2) * 0.995) { l = (l1 + l2) * 0.995; b.copy(a).addScaledVector(d, l); }
    const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return out.copy(a).addScaledVector(d, x).addScaledVector(p, h);
}
