// Procedural human body: simple shaped parts (lathes, ellipsoids, boxes) merged into ONE
// rigidly/smoothly skinned SkinnedMesh with vertex colours, so a whole person is a single draw
// call sharing one material with every other avatar. Built standing on y = 0, ~1.75 m tall,
// facing -z (yaw 0), with the character's right hand on +x.
import {
    Bone, BufferGeometry, BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
    MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Sphere, SphereGeometry, Uint16BufferAttribute,
    Vector2, Vector3,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Look } from './look.ts';

// bone indices
export const B = {
    root: 0, hips: 1, spine: 2, chest: 3, neck: 4, head: 5,
    shR: 6, elR: 7, haR: 8, shL: 9, elL: 10, haL: 11,
    thR: 12, knR: 13, ftR: 14, thL: 15, knL: 16, ftL: 17,
} as const;
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 3, 9, 10, 1, 12, 13, 1, 15, 16];

/** Rest-pose world positions of the joints for a given shoulder width factor. */
function joints(bw: number): Vector3[] {
    const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
    const arm = (s: number) => [v(s * 0.18 * bw, 1.415), v(s * 0.205 * bw, 1.13, 0.01), v(s * 0.225 * bw, 0.885, -0.005)];
    const leg = (s: number) => [v(s * 0.095, 0.92), v(s * 0.097, 0.5, -0.005), v(s * 0.098, 0.085, 0.01)];
    return [v(0, 0), v(0, 0.94), v(0, 1.04), v(0, 1.24), v(0, 1.47), v(0, 1.55, -0.005), ...arm(1), ...arm(-1), ...leg(1), ...leg(-1)];
}

/** One shared material for every avatar (colours live in the vertices). */
export const bodyMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });

type Weights = number | ((p: Vector3) => [number, number, number]); // [boneA, boneB, weightA]

class Builder {
    parts: BufferGeometry[] = [];
    private p = new Vector3();
    add(geo: BufferGeometry, colour: Color, w: Weights) {
        geo.deleteAttribute('uv');
        if (!geo.index) throw new Error('avatar part must be indexed');
        const pos = geo.attributes.position, n = pos.count;
        const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
            col[i * 3] = colour.r; col[i * 3 + 1] = colour.g; col[i * 3 + 2] = colour.b;
            if (typeof w === 'number') { si[i * 4] = w; sw[i * 4] = 1; }
            else {
                const [a, b, wa] = w(this.p.fromBufferAttribute(pos, i));
                si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = wa; sw[i * 4 + 1] = 1 - wa;
            }
        }
        geo.setAttribute('color', new Float32BufferAttribute(col, 3));
        geo.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4));
        geo.setAttribute('skinWeight', new Float32BufferAttribute(sw, 4));
        this.parts.push(geo);
    }
}

/** Lathe "capsule" with different end radii, hanging from y=0 down to y=-len. */
function taper(r0: number, r1: number, len: number, radial = 10) {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 8; pts.push(new Vector2(r1 * Math.cos(a) + 1e-4, -len + r1 * Math.sin(a))); }
    for (let i = 0; i <= 4; i++) { const a = (i * Math.PI) / 8; pts.push(new Vector2(r0 * Math.cos(a) + 1e-4, r0 * Math.sin(a))); }
    return new LatheGeometry(pts, radial);
}

/** Tapered limb from joint a to joint b. */
function limb(a: Vector3, b: Vector3, r0: number, r1: number) {
    const d = new Vector3().subVectors(b, a);
    const g = taper(r0, r1, d.length());
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), d.normalize()));
    return g.translate(a.x, a.y, a.z);
}

function ellipsoid(rx: number, ry: number, rz: number, x: number, y: number, z: number, w = 14, h = 10) {
    return new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
}

/** Unit sphere tapered into an egg: narrower jaw, receding back of the jaw, chin slightly forward. */
function headShape() {
    const s = new SphereGeometry(1, 20, 16);
    s.deleteAttribute('uv'); s.deleteAttribute('normal');
    const g = mergeVertices(s); s.dispose();
    const p = g.attributes.position as Float32BufferAttribute;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), lo = Math.max(0, -y) ** 2;
        p.setXYZ(i, x * (1 - 0.3 * lo), y, z * (z > 0 ? 1 - 0.3 * lo : 1 - 0.08 * lo) - 0.04 * lo);
    }
    g.computeVertexNormals();
    return g;
}

const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export function buildBody(look: Look) {
    const bw = look.build;
    const J = joints(bw);
    const k = new Builder();
    const { skin, hair, jacket, jacketTrim, trousers, shoes, sole } = look;

    // --- torso: jacket lathe (oval section), smoothly weighted hips -> spine -> chest
    const prof: [number, number][] = [
        [0.16, 0.8], [0.168, 0.84], [0.17, 0.92], [0.163, 1.02], [0.162, 1.12], [0.172, 1.22], [0.182, 1.3],
        [0.184, 1.36], [0.172, 1.415], [0.14, 1.455], [0.085, 1.48], [0.001, 1.485],
    ];
    const torso = new LatheGeometry(prof.map(([r, y]) => new Vector2(r, y)), 20).scale(bw, 1, 0.68);
    { // let the hem flare a little front and back (room for the thighs in a stride)
        const p = torso.attributes.position as Float32BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 + 0.22 * smooth(0.98, 0.8, p.getY(i))));
    }
    // the jacket's lower part partly follows the thighs so a stride doesn't push the legs through it
    const hem = (p: Vector3): [number, number, number] =>
        [B.hips, p.x > 0 ? B.thR : B.thL, 1 - smooth(1.0, 0.8, p.y) * smooth(0.0, 0.1, Math.abs(p.x))];
    k.add(torso, jacket, (p) => p.y < 0.99 ? hem(p) : p.y < 1.08 ? [B.hips, B.spine, 1 - smooth(0.96, 1.08, p.y)] : [B.spine, B.chest, 1 - smooth(1.1, 1.3, p.y)]);
    // hem band and collar in a darker trim
    k.add(new CylinderGeometry(0.174 * bw, 0.167 * bw, 0.035, 20, 1, true).scale(1, 1, 0.826).translate(0, 0.815, 0), jacketTrim, hem);
    k.add(new CylinderGeometry(0.07, 0.092, 0.065, 14, 1, true).scale(1, 1, 0.85).translate(0, 1.48, 0.005), jacketTrim, B.chest);
    // trousers seat/crotch under the jacket
    k.add(ellipsoid(0.135, 0.11, 0.088, 0, 0.87, 0.005, 14, 8), trousers, B.hips);

    // --- neck + head
    k.add(new CylinderGeometry(0.048, 0.055, 0.15, 10).translate(0, 1.5, 0.008), skin, B.neck);
    const H = new Vector3(0, 1.635, -0.005); // head centre
    k.add(headShape().scale(0.087, 0.114, 0.099).translate(H.x, H.y, H.z), skin, B.head);
    k.add(ellipsoid(0.013, 0.028, 0.02, 0.088, 1.628, 0.0, 8, 6), skin, B.head); // ears
    k.add(ellipsoid(0.013, 0.028, 0.02, -0.088, 1.628, 0.0, 8, 6), skin, B.head);
    k.add(new BoxGeometry(0.022, 0.042, 0.03).rotateX(-0.3).translate(0, 1.622, -0.103), skin, B.head); // nose
    const dark = new Color('#1a1410'), lips = skin.clone().lerp(new Color('#8a3a34'), 0.35).multiplyScalar(0.8);
    for (const s of [1, -1]) {
        k.add(ellipsoid(0.012, 0.01, 0.008, s * 0.033, 1.648, -0.092, 8, 6), dark, B.head); // eyes
        k.add(new BoxGeometry(0.032, 0.009, 0.012).rotateZ(s * -0.12).translate(s * 0.034, 1.673, -0.091), hair.clone().multiplyScalar(0.8), B.head); // brows
    }
    k.add(new BoxGeometry(0.034, 0.007, 0.01).translate(0, 1.582, -0.098), lips, B.head);

    // --- hair / cap
    const hairCap = (rx: number, ry: number, rz: number, theta: number, tilt: number) =>
        new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, theta).scale(rx, ry, rz).rotateX(tilt).translate(0, 1.645, 0.006);
    if (look.hairStyle === 'buzz') k.add(hairCap(0.094, 0.121, 0.106, Math.PI * 0.53, 0.35), hair, B.head);
    else k.add(hairCap(0.1, 0.126, 0.112, Math.PI * 0.56, 0.45), hair, B.head);
    if (look.hairStyle === 'long') {
        k.add(ellipsoid(0.1, 0.16, 0.062, 0, 1.53, 0.052, 14, 10), hair, B.head);
        k.add(ellipsoid(0.104, 0.1, 0.1, 0, 1.635, 0.015, 14, 10), hair, B.head); // volume over the ears
    }
    if (look.hairStyle === 'cap') {
        k.add(new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.1, 0.085, 0.112).rotateX(0.12).translate(0, 1.668, 0.006), look.cap, B.head);
        k.add(new CylinderGeometry(1, 1, 1, 18).scale(0.085, 0.012, 0.08).rotateX(-0.12).translate(0, 1.672, -0.095), look.cap, B.head);
        k.add(new CylinderGeometry(0.1, 0.1, 0.012, 18, 1, true).scale(1, 1, 1.12).rotateX(0.12).translate(0, 1.668, 0.006), look.cap.clone().multiplyScalar(0.6), B.head);
    }

    // --- arms (jacket sleeves, skin hands)
    for (const [sh, el, ha, s] of [[B.shR, B.elR, B.haR, 1], [B.shL, B.elL, B.haL, -1]] as const) {
        k.add(limb(J[sh], J[el], 0.05, 0.043), jacket, sh);
        k.add(limb(J[el], J[ha], 0.044, 0.037), jacket, el);
        k.add(new CylinderGeometry(0.039, 0.039, 0.025, 10, 1, true).translate(J[ha].x, J[ha].y + 0.02, J[ha].z), jacketTrim, el); // cuff
        const w = J[ha];
        k.add(ellipsoid(0.022, 0.075, 0.042, w.x + s * 0.003, w.y - 0.07, w.z - 0.004, 10, 8), skin, ha); // palm + fingers
        k.add(ellipsoid(0.014, 0.032, 0.014, w.x - s * 0.012, w.y - 0.045, w.z - 0.035, 6, 6), skin, ha); // thumb
    }

    // --- legs (trousers, shoes)
    for (const [th, kn, ft] of [[B.thR, B.knR, B.ftR], [B.thL, B.knL, B.ftL]] as const) {
        k.add(limb(J[th], J[kn], 0.066, 0.055), trousers, th);
        k.add(limb(J[kn], J[ft], 0.058, 0.047), trousers, kn);
        const a = J[ft];
        k.add(ellipsoid(0.049, 0.05, 0.128, a.x, 0.057, a.z - 0.05, 14, 8), shoes, ft);
        k.add(new CylinderGeometry(0.94, 1, 0.022, 16).scale(0.047, 1, 0.13).translate(a.x, 0.012, a.z - 0.05), sole, ft);
    }

    const geo = mergeGeometries(k.parts, false)!;
    for (const g of k.parts) g.dispose();

    // --- skeleton
    const bones = J.map(() => new Bone());
    bones.forEach((b, i) => {
        const p = PARENT[i];
        b.position.copy(J[i]);
        if (p >= 0) { b.position.sub(J[p]); bones[p].add(b); }
    });
    const mesh = new SkinnedMesh(geo, bodyMaterial);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new Skeleton(bones));
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.4);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, bones, rest: J };
}
