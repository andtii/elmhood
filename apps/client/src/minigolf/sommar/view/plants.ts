// What grows on the island: palms along the beach and round the lane, ferns, taro, bananas, hibiscus and
// birds of paradise near where one plays, and the jungle's crowns up the mountains.
import { BufferAttribute, type BufferGeometry, Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, type Material, MeshStandardMaterial, Euler, Quaternion, Vector3 } from 'three';
import { WATERS } from '../holes.ts';
import { coverAt, DOOR, free, fromHole, green, groundAt, inland, laneDist, noise, PLACES, rnd2, toHole, vista } from '../land.ts';
import { oneMesh, pieces, type Models } from '../models.ts';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafMat, modelMat, patch } from './mats.ts';

type Spot = { x: number; z: number; s: number; yaw: number; lean?: number; y?: number };
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3();

/** Copies of one shape, gathered in squares `size` m wide so that those out of sight aren't drawn. */
export function many(geo: BufferGeometry, mat: Material, spots: Spot[], size: number, depth?: Material, cast = true): InstancedMesh[] {
    const squares = new Map<string, Spot[]>();
    for (const q of spots) { const k = `${Math.floor(q.x / size)},${Math.floor(q.z / size)}`; const l = squares.get(k); if (l) l.push(q); else squares.set(k, [q]); }
    return [...squares.values()].map((l) => {
        const mesh = new InstancedMesh(geo, mat, l.length);
        l.forEach((q, i) => mesh.setMatrixAt(i, M.compose(P.set(q.x, q.y ?? groundAt(q.x, q.z) - 0.02 * q.s, q.z), Q.setFromEuler(E.set(q.lean ?? 0, q.yaw, 0, 'YXZ')), S.setScalar(q.s))));
        if (depth) mesh.customDepthMaterial = depth as never;
        mesh.castShadow = cast; mesh.receiveShadow = true; mesh.computeBoundingSphere(); return mesh;
    });
}

/** `n` places in the ring r0..r1 round the lane's middle that `ok` likes, at least `apart` m from each other. */
function scatter(n: number, seed: number, r0: number, r1: number, apart: number, ok: (x: number, z: number) => boolean, size: [number, number], at = PLACES[0]!): Spot[] {
    const out: Spot[] = [];
    for (let k = 0; k < n * 14 && out.length < n; k++) {
        const a = rnd2(k, seed) * 6.2832, r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * rnd2(k, seed + 1)), x = at.x + Math.cos(a) * r, z = at.z - 5 + Math.sin(a) * r;
        if (!ok(x, z) || out.some((q) => Math.hypot(q.x - x, q.z - z) < apart)) continue;
        out.push({ x, z, s: size[0] + (size[1] - size[0]) * rnd2(k, seed + 2), yaw: rnd2(k, seed + 3) * 6.2832 });
    }
    return out;
}

/** Whether (x, z) lies where the camera goes or looks from: behind the tee and over the lane. */
const inView = (x: number, z: number, side: number) => PLACES.some((p) => Math.abs(x - p.x) < side && z - p.z > -11 && z - p.z < 5.5);
/** Whether a tall plant at (x, z), its crown `r` m wide, would hang before the camera that looks out over a hole (scene.ts, 'survey'). */
const inSurvey = (x: number, z: number, r: number) => PLACES.some((_, i) => { const [u, v] = toHole(i, x, z), k = Math.min(1, Math.max(0, (v + 0.6) / 6.2)); return v > -0.6 - r && v < 9 && Math.abs(u - 4.2 * (1 - k)) < r; });

export function makePlants(models: Models, share: number): InstancedMesh[] {
    for (const n of ['rockA', 'rockB', 'rockC']) for (const m of pieces(models.rocks, n)) (m.material as MeshStandardMaterial).color.setRGB(0.10, 0.075, 0.06);
    const plants = models.plants, still = modelMat(), palm = leafMat(0.0016, 'palm', true), low = leafMat(0.028, 'low'), out: InstancedMesh[] = [];
    const palms = (name: 'palmA' | 'palmB', l: Spot[]) => out.push(...many(oneMesh(plants, `${name}_`), palm.mat, l, 14, palm.depth));
    // the palms one sees most stand where they frame the view; the rest as they fall
    const dry = (x: number, z: number) => inland(x, z) > 4 && !vista(x, z);
    palms('palmA', [{ x: -4.6, z: -3.4, s: 1, yaw: 2.6 }, { x: -6.3, z: -8.2, s: 1.1, yaw: 3.3 }, { x: 8.2, z: -13.6, s: 1.12, yaw: 5.9 }, { x: DOOR.x + 2.1, z: DOOR.z - 0.6, s: 0.95, yaw: 5.6 }]);
    palms('palmB', [{ x: -5.5, z: -4.6, s: 1, yaw: 0.5 }, { x: 5.0, z: -2.6, s: 0.95, yaw: 3.0 }, { x: -8.6, z: -15.4, s: 1.1, yaw: 1.2 }]);
    out.push(...many(oneMesh(plants, 'palmFar_'), palm.mat, scatter(Math.round(12 * share), 210, 13, 34, 4, (x, z) => dry(x, z) && free(x, z, 1.5) && !inView(x, z, 5) && !inSurvey(x, z, 4.5), [0.8, 1.25]), 14, palm.depth));
    out.push(...many(oneMesh(plants, 'palmFar_'), palm.mat, scatter(Math.round(210 * share), 250, 34, 150, 3.5, (x, z) => { const d = inland(x, z); return d > 3 && d < 75 && !vista(x, z) && groundAt(x, z) < 24 && laneDist(x, z, 9) > 4 && !inView(x, z, 5) && !inSurvey(x, z, 4.8); }, [0.85, 1.5]), 60, palm.depth, false));

    const grows = (m: number, wide: number) => (x: number, z: number) => green(x, z) > 13 && free(x, z, m) && !inView(x, z, wide);
    // a bush throws the shadow of a plain round shape in it, which isn't seen; bananas their own, the rest none
    const unseen = new MeshStandardMaterial({ colorWrite: false, depthWrite: false }), round = oneMesh(plants, 'bush_core').scale(1.18, 1.1, 1.18);
    const leaf = (name: string, l: Spot[]) => { out.push(...many(oneMesh(plants, name), low.mat, l, 12, low.depth, name === 'banana_')); if (name === 'bush_') out.push(...many(round, unseen, l, 12)); };
    leaf('fern_', scatter(Math.round(26 * share), 310, 3, 19, 1.0, grows(0.9, 1.7), [0.55, 1.05]).map((q) => ({ ...q, y: groundAt(q.x, q.z) + 0.25 * q.s })));
    leaf('taro_', scatter(Math.round(46 * share), 330, 3, 22, 0.9, grows(1.4, 2.2), [0.55, 1.15]));
    leaf('banana_', scatter(Math.round(18 * share), 350, 8, 26, 2.2, (x, z) => grows(1.5, 4.6)(x, z) && !vista(x, z) && !inSurvey(x, z, 2.6), [1.1, 1.7]));
    leaf('bush_', [{ x: -2.1, z: 0.6, s: 0.8, yaw: 1 }, { x: 3.1, z: -3.7, s: 0.72, yaw: 2 }, { x: -1.9, z: -3.5, s: 0.7, yaw: 4 }, { x: 5.4, z: -9.6, s: 1, yaw: 3 }, { x: DOOR.x - 1.75, z: DOOR.z + 0.9, s: 0.9, yaw: 0 },
        ...scatter(Math.round(13 * share), 370, 5, 20, 1.8, grows(1.2, 3), [0.75, 1.2])]);
    leaf('bird_', scatter(Math.round(30 * share), 390, 2, 15, 0.8, grows(0.7, 1.5), [0.55, 0.85]));
    // and round the holes further on
    PLACES.slice(1).forEach((p, i) => {
        const s0 = 1000 * (i + 1), some = (name: string, n: number, k: number, r0: number, r1: number, apart: number, m: number, wide: number, size: [number, number]) => leaf(name, scatter(Math.round(n * share), s0 + k, r0, r1, apart, (x, z) => grows(m, wide)(x, z) && !(name === 'banana_' && (vista(x, z) || inSurvey(x, z, 2.6))), size, p).map((q) => (name === 'fern_' ? { ...q, y: groundAt(q.x, q.z) + 0.25 * q.s } : q)));
        some('fern_', 12, 0, 3, 12, 1.0, 0.9, 2.2, [0.5, 0.95]); some('taro_', 26, 10, 3, 12, 0.8, 0.8, 2.2, [0.5, 1.0]); some('bird_', 18, 20, 2, 11, 0.8, 0.7, 2, [0.55, 0.85]); some('bush_', 7, 30, 4, 12, 2, 1.1, 2.7, [0.7, 1.05]); some('banana_', 7, 40, 8, 15, 2.2, 1.5, 4.4, [1.1, 1.6]);
        out.push(...many(oneMesh(plants, 'palmFar_'), palm.mat, scatter(Math.round(6 * share), s0 + 50, 9, 16, 4, (x, z) => dry(x, z) && free(x, z, 1.5) && !inView(x, z, 4.6) && !inSurvey(x, z, 4.5), [0.85, 1.2], p), 14, palm.depth));
        out.push(...many(oneMesh(plants, 'blossom_'), still, scatter(Math.round(40 * share), s0 + 60, 1, 9, 0.2, (x, z) => free(x, z, 0.25), [0.7, 1.1], p).map((q) => ({ ...q, y: groundAt(q.x, q.z) + 0.03 })), 30, undefined, false));
        // stones along the water
        const banks: Spot[] = []; for (const w of WATERS[p.n]?.brooks ?? []) for (let k = 0; k < w.length * 9; k++) { const f = rnd2(k, s0 + 70) * (w.length - 1), a = w[Math.floor(f)]!, b = w[Math.floor(f) + 1]!, t = f % 1, side = rnd2(k, s0 + 71) < 0.5 ? -1 : 1, l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = (a[3] + 0.05 + 0.10 * rnd2(k, s0 + 72)) * side, [x, , z] = fromHole(i + 1, a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * d, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * d); if (laneDist(x, z, 1) > 0.16) banks.push({ x, z, s: 0.045 + 0.07 * rnd2(k, s0 + 73) ** 2, yaw: rnd2(k, s0 + 74) * 6.28 }); }
        out.push(...many(oneMesh(models.rocks, 'rockC'), still, banks, 30));
    });
    // fallen blossoms in the grass
    out.push(...many(oneMesh(plants, 'blossom_'), still, scatter(Math.round(90 * share), 410, 1, 12, 0.2, (x, z) => green(x, z) > 12 && free(x, z, 0.25), [0.7, 1.1]).map((q) => ({ ...q, y: groundAt(q.x, q.z) + 0.03 })), 30, undefined, false));
    // rocks: some on the lawn, more down on the beach and in the water's edge
    for (const [i, name] of ['rockA', 'rockB', 'rockC'].entries()) out.push(...many(oneMesh(models.rocks, name), still, [
        ...scatter(Math.round(8 * share), 430 + i * 10, 6, 24, 2, (x, z) => inland(x, z) > 12 && free(x, z, 1.1) && !inView(x, z, 2.4), [0.3, 0.7]),
        ...scatter(Math.round(14 * share), 460 + i * 10, 14, 90, 3, (x, z) => { const d = inland(x, z); return d > -9 && d < 5 && noise(x / 14, z / 14) > 0.52; }, [0.7, 2.6]),
    ], 40));
    out.push(...jungle(Math.round(5600 * share)));
    return out;
}

/** The jungle: round crowns, each a lump of leaves, close together wherever the ground isn't bare rock. */
function jungle(n: number): InstancedMesh[] {
    // the finer the nearer
    const crown = (detail: number) => { const g = mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')), p = g.getAttribute('position') as BufferAttribute, v = new Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.62 + 0.42 * noise(v.x * 2.3 + 9, v.y * 2.3 + v.z * 2.9) + 0.3 * noise(v.x * 6.1 + v.y * 3, v.z * 6.3 + 20 - v.y * 4); p.setXYZ(i, v.x * k, Math.max(-0.35, v.y * k * 0.8), v.z * k); }
    g.computeVertexNormals(); return g; }, shapes = [crown(3), crown(1)] as const;
    const mat = patch(new MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.7 }), 'sommar-jungle', {
        head: 'attribute vec3 tint; varying vec3 vTint;', begin: 'vTint = tint * (0.55 + 0.55 * smoothstep(-0.3, 0.8, position.y));', pars: 'varying vec3 vTint;',
        colour: 'float lf = texture2D(uNoise, vWorld.xz * 0.13 + vWorld.y * vec2(0.09, 0.15)).a, lg = texture2D(uNoise, vWorld.xz * 0.9 + vWorld.y * 0.7).b; diffuseColor.rgb = vTint * (0.45 + 1.0 * lf) * (0.7 + 0.6 * lg);',
    });
    const squares = new Map<string, Spot[]>();
    for (let k = 0, got = 0; k < n * 6 && got < n; k++) {
        const x = -110 + 320 * rnd2(k, 510), z = 60 - 330 * rnd2(k, 511), d = inland(x, z);
        if (d < 27 || (x > -46 && x < 64 && z > -46) || (vista(x, z) && z > -84) || (Math.abs(x - 9) < 13 && z > -108 && z < -60)) continue;
        const h = groundAt(x, z), sl = Math.hypot(groundAt(x + 1.5, z) - h, groundAt(x, z + 1.5) - h) / 1.5; if (coverAt(x, z, h, sl)[2] > 0.55 || laneDist(x, z, 14) < 13) continue;
        const key = `${Math.hypot(x - 20, z + 5) < 85 ? 0 : 1},${Math.floor(x / 80)},${Math.floor(z / 80)}`, q = { x, z, y: h + 0.4, s: (1.3 + 1.9 * rnd2(k, 512)) * (1 + Math.min(1, d / 200)), yaw: rnd2(k, 513) * 6.28 };
        const l = squares.get(key); if (l) l.push(q); else squares.set(key, [q]); got++;
    }
    const c = new Color();
    return [...squares].map(([key, l]) => {
        const geo = shapes[Number(key[0]) as 0 | 1].clone(), tint = new Float32Array(l.length * 3);
        l.forEach((q, i) => c.setRGB(0.045 + 0.09 * rnd2(Math.round(q.x * 9), 521), 0.16 + 0.12 * rnd2(Math.round(q.z * 9), 522), 0.03).toArray(tint, i * 3));
        geo.setAttribute('tint', new InstancedBufferAttribute(tint, 3));
        return many(geo, mat, l, 1e6, undefined, false)[0]!;
    });
}
