// What grows on a wood's floor near by: blueberry where the ground is painted with it (town-kit's open-ground.ts),
// ferns, and stones with moss on them. By the forest's trees and the place alone, so everyone sees the same; of the
// crowns' own material, and only round the camera. Low and never solid: one walks through it, and mushrooms
// (svamp/patches.ts), which stand nearer the trunks, are seen.
import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { TOUCH } from '../../device.ts';
import { seasonLook } from '../../sky/materials.ts';
import { asSeen } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { Geo } from './geo.ts';
import { rng } from './rand.ts';
import { sedge } from './sedge.ts';
import { BOUGH, UV_BIRCH, WHITE } from './species.ts';
import type { Growth } from './undergrowthPlan.ts';

/** How far (m) from the camera it stands; it grows up out of the ground over the last metres. */
const REACH = TOUCH ? 26 : 36, GROWS = 9;
const UP = (x: number, z: number) => new Vector3(x * 0.6, 1, z * 0.6).normalize();

/** Tufts of blueberry running together, some three metres across and not knee-high. */
function berries(): BufferGeometry {
    const g = new Geo(), r = rng(61);
    for (const [x, z, w] of [[0, 0, 0.6], [0.78, 0.3, 0.5], [-0.3, 0.8, 0.52], [-0.85, -0.2, 0.46], [0.25, -0.85, 0.55], [1.15, -0.55, 0.4]] as const) for (let k = 0; k < 4; k++) {
        const a = (k / 4) * 6.28 + r(), lean = 0.35 + r() * 0.5, out = 0.18 * w, c = new Vector3(x + Math.cos(a) * out, 0.11 * (w / 0.55), z + Math.sin(a) * out);
        const ex = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w * 0.62), ey = new Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize().multiplyScalar(0.21 * (w / 0.55));
        g.card(c, ex, ey, UV_BIRCH, (p) => UP(p.x - x, p.z - z), (p) => { const v = 0.25 + 1.5 * Math.max(0, p.y); return new Color(0.5 * v, 0.74 * v, 0.55 * v); });
    }
    return g.geometry();
}

/** A fern's colour through its year, on the bough's green: green, then yellow from the tips in, then the brown of bracken that has withered. */
const FERN = { green: [[1.25, 1.55, 0.75], [1.25, 1.55, 0.75]], yellow: [[1.7, 1.6, 0.6], [3.3, 2.15, 0.6]], brown: [[2.5, 1.2, 0.7], [3.1, 1.35, 0.75]] } as const;

/** A stone with moss on it, a smaller one, and a fern between them, of what colour. */
function rough(fern: keyof typeof FERN | null): BufferGeometry {
    const g = new Geo(), r = rng(67);
    for (const [x, z, w] of [[0, 0, 0.48], [0.62, -0.28, 0.24]] as const) {
        g.blob([x, w * 0.18, z], [w, w * 0.62, w * 0.8], 0, 0.22, r, (ny) => (ny > 0.35 ? new Color(0.13, 0.18, 0.05) : new Color(0.17, 0.165, 0.155).multiplyScalar(0.8 + 0.4 * ny)), WHITE);
    }
    if (fern) for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.28 + r() * 0.5, L = 0.55 + r() * 0.2, cs = Math.cos(a), sn = Math.sin(a), at = (d: number, y: number, s: number): [number, number, number] => [-0.55 + cs * d - sn * s, y, 0.45 + sn * d + cs * s];
        // a frond in two pieces: up, and over
        const row = [at(0.04, 0, 0), at(L * 0.5, 0.4, 0), at(L * 1.05, 0.26, 0)], u = [BOUGH[0], (BOUGH[0] + BOUGH[1]) / 2, BOUGH[1]], w = [0.05, 0.13, 0.08];
        const first = g.count;
        row.forEach((p, i) => { for (const s of [-1, 1]) g.vert([p[0] - sn * s * w[i]!, p[1], p[2] + cs * s * w[i]!], UP(cs * 0.6, sn * 0.6), u[i]!, 0.5 + 0.5 * s, new Color(...FERN[fern][0]).lerp(new Color(...FERN[fern][1]), Math.min(1, i / 2 + (k % 3) * 0.2)).multiplyScalar((0.55 + 0.25 * i) * (fern === 'brown' ? 0.8 : 1))); });
        for (const i of [0, 2]) g.idx.push(first + i, first + i + 1, first + i + 2, first + i + 1, first + i + 3, first + i + 2);
    }
    return g.geometry();
}

/** Makes room for at most so many of a model, drawn with the crowns' material (trees.ts Stand) or `mat`, `tinted` each its own colour. */
export type PutStand = (most: number, geo: BufferGeometry, tinted?: boolean, mat?: Material) => { set(m: Float32Array, c: Float32Array, order: Uint16Array, from: number, to: number, throwing: number): void };

let made: Record<'berries' | 'rough' | 'yellow' | 'brown' | 'bare' | 'sedge' | 'straw', BufferGeometry> | undefined;

/** Puts a wood's undergrowth in `parent`, by `stand` (trees.ts: instanced, of the crowns' material); what it gives takes it away. `clear`: false where
 *  nothing may stand (a path, a house); asked once for each, when the camera comes near. */
export function buildUndergrowth(t: GenTile, list: readonly Growth[], clear: (x: number, z: number) => boolean, stand: PutStand): (() => void) | null {
    if (!list.length) return null;
    const models = made ??= { berries: berries(), rough: rough('green'), yellow: rough('yellow'), brown: rough('brown'), bare: rough(null), sedge: sedge(false), straw: sedge(true) }, up = new Vector3(0, 1, 0), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3();
    // (the ferns turn a little before the trees and wither with them; in winter they are gone and the sedge is straw)
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, now = { berries: models.berries, rough: leaves < 0.35 ? models.bare : autumn > 0.7 ? models.brown : autumn > 0.15 ? models.yellow : models.rough, sedge: dull > 0.4 ? models.straw : models.sedge };
    const kinds = (['berries', 'rough', 'sedge'] as const).flatMap((kind) => {
        const own = list.filter((g) => g.kind === kind);
        return own.length ? [{ own, y: own.map((g) => sampleGrid(t.terrain[0], g.x, g.z) - 0.03), m: new Float32Array(own.length * 16), c: new Float32Array(own.length * 3).fill(1), order: new Uint16Array(own.length), may: new Int8Array(own.length), stand: stand(own.length, now[kind]) }] : [];
    });
    return asSeen(t.bounds, REACH, (x, z) => {
        for (const k of kinds) {
            let n = 0;
            k.own.forEach((g, i) => {
                const d = Math.hypot(g.x - x, g.z - z);
                if (d >= REACH) return;
                if ((k.may[i] ||= clear(g.x, g.z) ? 1 : -1) < 0) return;
                const s = g.s * Math.min(1, (REACH - d) / GROWS);
                m.compose(p.set(g.x, k.y[i]!, g.z), q.setFromAxisAngle(up, g.yaw), sv.setScalar(s)).toArray(k.m, i * 16);
                k.order[n++] = i;
            });
            k.stand.set(k.m, k.c, k.order, 0, n, 0);
        }
    });
}
