// The mushrooms and the stall, made once. Each kind of mushroom is one merged geometry with its
// colours in the vertices (drawn instanced, Forest.tsx); the stall is a few merged pieces too.
// Sizes are a little larger than life, so a mushroom can be seen from a few steps in the moss.
import {
    BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
    Matrix4, MeshStandardMaterial, OctahedronGeometry, Quaternion, SphereGeometry, Vector2, Vector3, Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kind } from './season.ts';

/** One part: a geometry moved, turned, scaled and painted. */
function paint(g: BufferGeometry, colour: string, at: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0]): BufferGeometry {
    const geo = (g.index ? g.toNonIndexed() : g.clone());
    g.dispose();
    geo.deleteAttribute('uv');
    geo.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale)));
    const c = new Color(colour), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new Float32BufferAttribute(a, 3));
    return geo;
}
const merge = (parts: BufferGeometry[]) => { const m = mergeGeometries(parts)!; for (const p of parts) p.dispose(); m.computeBoundingSphere(); return m; };
const lathe = (pts: [number, number][], seg = 10) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);

/** Chanterelle: one egg-yolk funnel, stem flaring into a wavy-edged cap. */
function kantarell() {
    return merge([
        paint(lathe([[0, 0], [0.022, 0], [0.026, 0.06], [0.07, 0.12], [0.088, 0.135], [0.08, 0.142], [0.04, 0.128], [0, 0.118]]), '#F2B43C'),
        paint(lathe([[0.03, 0.075], [0.066, 0.117], [0.07, 0.12]], 10), '#E09A2C'),
    ]);
}
/** Yellowfoot: a thin yellow stem under a small brown funnel. */
function trattkantarell() {
    return merge([
        paint(new CylinderGeometry(0.014, 0.018, 0.12, 6), '#E8C25A', [0, 0.06, 0]),
        paint(lathe([[0.014, 0.115], [0.05, 0.14], [0.058, 0.15], [0.05, 0.153], [0.02, 0.138], [0, 0.135]]), '#6E4A2C'),
    ]);
}
/** Porcini (Karl Johan): a fat pale stem, a brown bun of a cap. */
function karljohan() {
    return merge([
        paint(new CylinderGeometry(0.045, 0.065, 0.14, 9), '#E8DCC0', [0, 0.07, 0]),
        paint(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#8A5630', [0, 0.125, 0], [0.12, 0.075, 0.12]),
        paint(new CylinderGeometry(0.115, 0.115, 0.012, 12), '#D9C58E', [0, 0.124, 0]),
    ]);
}
/** Fly agaric: white stem with a ring, a red cap with white spots. Poisonous: left standing. */
function flugsvamp() {
    const parts = [
        paint(new CylinderGeometry(0.022, 0.035, 0.2, 8), '#F6EFE4', [0, 0.1, 0]),
        paint(new CylinderGeometry(0.04, 0.026, 0.02, 8), '#F6EFE4', [0, 0.15, 0]),
        paint(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#D0352C', [0, 0.19, 0], [0.12, 0.065, 0.12]),
    ];
    for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = i === 0 ? 0 : 0.035 + (i % 3) * 0.022, h = Math.sqrt(Math.max(0, 1 - (r / 0.12) ** 2));
        parts.push(paint(new SphereGeometry(1, 5, 3), '#FFFFFF', [Math.cos(a) * r, 0.19 + 0.065 * h, Math.sin(a) * r], [0.012, 0.006, 0.012]));
    }
    return merge(parts);
}

let made: Record<Kind, BufferGeometry> | null = null;
/** The kinds' geometries, made the first time asked. Never dispose them. */
export const shroomGeo = (): Record<Kind, BufferGeometry> => (made ??= { kantarell: kantarell(), trattkantarell: trattkantarell(), karljohan: karljohan(), flugsvamp: flugsvamp() });

/** The mushrooms' one material: colours in the vertices. */
export const shroomMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

/** The book's glint over a mushroom: a small spinning diamond. */
export const glintGeo = () => paint(new OctahedronGeometry(0.06, 0), '#FFD97A');

/** The stall: a wooden counter with crates of mushrooms, a striped awning on posts and a sign.
 *  Its front (the counter) faces +z in its own frame, 2.4 m wide; the seller stands behind, at −z. */
export function stallGeo(): BufferGeometry {
    const W = 2.4, D = 0.9, wood = '#8A5A36', dark = '#6B4428';
    const p: BufferGeometry[] = [
        // counter: front, top, sides
        paint(new BoxGeometry(W, 0.9, 0.06), wood, [0, 0.45, D / 2]),
        paint(new BoxGeometry(W + 0.1, 0.06, D + 0.1), dark, [0, 0.93, 0]),
        paint(new BoxGeometry(0.06, 0.9, D), wood, [-W / 2, 0.45, 0]),
        paint(new BoxGeometry(0.06, 0.9, D), wood, [W / 2, 0.45, 0]),
        // the planks drawn on the front
        ...[0.2, 0.45, 0.7].map((y) => paint(new BoxGeometry(W, 0.02, 0.02), dark, [0, y, D / 2 + 0.03])),
    ];
    // posts and the awning's red and white stripes, sloping down to the front
    for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) p.push(paint(new BoxGeometry(0.07, z < 0 ? 2.45 : 2.2, 0.07), dark, [x, z < 0 ? 1.225 : 1.1, z]));
    const stripes = 8, sw = (W + 0.4) / stripes;
    for (let i = 0; i < stripes; i++) {
        p.push(paint(new BoxGeometry(sw, 0.03, D + 0.5), i % 2 ? '#F6EFE4' : '#C9503A', [-W / 2 - 0.2 + sw * (i + 0.5), 2.33, 0.05], [1, 1, 1], [0.24, 0, 0]));
        // the scalloped edge hanging at the front
        p.push(paint(new ConeGeometry(sw / 2, 0.16, 4), i % 2 ? '#F6EFE4' : '#C9503A', [-W / 2 - 0.2 + sw * (i + 0.5), 2.14, D / 2 + 0.3], [1, 1, 0.3], [Math.PI, Math.PI / 4, 0]));
    }
    // three crates on the counter: chanterelles, yellowfoot, porcini (the heaps are a few bumps)
    const fill = ['#F2B43C', '#6E4A2C', '#8A5630'];
    [-0.75, 0, 0.75].forEach((x, i) => {
        p.push(paint(new BoxGeometry(0.6, 0.16, 0.45), '#C49A64', [x, 1.04, 0.05]));
        for (let j = 0; j < 7; j++) {
            const a = j * 2.1 + i, r = 0.06 + (j % 3) * 0.06;
            p.push(paint(new SphereGeometry(1, 6, 4), fill[i]!, [x + Math.cos(a) * r * 1.6, 1.13, 0.05 + Math.sin(a) * r], [0.07, 0.04, 0.07]));
        }
    });
    // the price board on a post beside it
    p.push(paint(new BoxGeometry(0.05, 1.3, 0.05), dark, [W / 2 + 0.5, 0.65, 0.5]));
    p.push(paint(new BoxGeometry(0.7, 0.5, 0.04), '#2E3A5C', [W / 2 + 0.5, 1.4, 0.5]));
    p.push(paint(new BoxGeometry(0.62, 0.42, 0.01), '#F6EFE4', [W / 2 + 0.5, 1.4, 0.525]));
    return merge(p);
}
