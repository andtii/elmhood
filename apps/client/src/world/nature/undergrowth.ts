// What grows on a wood's floor near by: blueberry where the ground is painted with it (town-kit's open-ground.ts),
// ferns, and stones with moss on them, young spruces, stumps and fallen trunks. By the forest's trees and the place alone, so everyone sees the same; of the
// crowns' own material, and only round the camera. Low and never solid: one walks through it, and mushrooms
// (svamp/patches.ts), which stand nearer the trunks, are seen.
import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { LITE, LITEST } from '../../device.ts';
import { seasonLook } from '../../sky/materials.ts';
import { asSeen, inView, mayBeInView } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { Geo } from './geo.ts';
import { rng } from './rand.ts';
import { sedge } from './sedge.ts';
import { BOUGH, UV_BIRCH, WHITE, speciesModels } from './species.ts';
import { LOG_LONG, LOG_R, type Growth } from './undergrowthPlan.ts';

/** How far (m) from the camera it stands; it grows up out of the ground over the last metres. */
const REACH = LITE ? 26 : 36, GROWS = 9;
/** A young spruce is so much wider for its height than a grown one. */
const BUSHY = 1.6;
const UP = (x: number, z: number) => new Vector3(x * 0.6, 1, z * 0.6).normalize();

const TUFTS = [[0, 0, 0.6], [0.78, 0.3, 0.5], [-0.3, 0.8, 0.52], [-0.85, -0.2, 0.46], [0.25, -0.85, 0.55], [1.15, -0.55, 0.4]] as const;
/** Tufts of blueberry running together, some three metres across and not knee-high. */
function berries(): BufferGeometry {
    const g = new Geo(), r = rng(61);
    for (const [x, z, w] of TUFTS) for (let k = 0; k < 4; k++) {
        const a = (k / 4) * 6.28 + r(), lean = 0.35 + r() * 0.5, out = 0.18 * w, c = new Vector3(x + Math.cos(a) * out, 0.11 * (w / 0.55), z + Math.sin(a) * out);
        const ex = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w * 0.62), ey = new Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize().multiplyScalar(0.21 * (w / 0.55));
        g.card(c, ex, ey, UV_BIRCH, (p) => UP(p.x - x, p.z - z), (p) => { const v = 0.25 + 1.5 * Math.max(0, p.y); return new Color(0.5 * v, 0.74 * v, 0.55 * v); });
    }
    return g.geometry();
}

/** The same tufts in winter: thin green-brown stalks, upright, that stick out of the snow. */
function stalks(): BufferGeometry {
    const g = new Geo(), r = rng(62);
    for (const [x, z, w] of TUFTS) for (let k = 0; k < 11; k++) {
        const a = k * 2.4 + r(), d = w * 0.75 * Math.sqrt((k + 0.5) / 11), cs = Math.cos(a), sn = Math.sin(a), px = x + cs * d, pz = z + sn * d, h = (0.13 + r() * 0.13) * (w / 0.5), b = r() * 6.28, wide = 0.006 + r() * 0.003, tone = 0.7 + r() * 0.6, first = g.count, c = new Color(0.1, 0.095, 0.035).multiplyScalar(tone);
        // a stalk, and a twig off it; they look to the side, so no snow lies on them
        for (const [dx, dy, dz, e] of [[0, -0.02, 0, -1], [0, -0.02, 0, 1], [cs * 0.05, h, sn * 0.05, 0], [cs * 0.02, h * 0.45, sn * 0.02, 0], [cs * 0.02, h * 0.55, sn * 0.02, 0], [Math.cos(b) * 0.08, h * 0.95, Math.sin(b) * 0.08, 0]] as const) g.vert([px + dx - Math.sin(b) * wide * e, dy, pz + dz + Math.cos(b) * wide * e], [cs, 0.1, sn], WHITE[0], WHITE[1], c);
        g.idx.push(first, first + 1, first + 2, first + 3, first + 5, first + 4);
    }
    return g.geometry();
}

const PALE = new Color(0.36, 0.25, 0.13), GREY = new Color(0.12, 0.1, 0.085), MOSS = new Color(0.1, 0.15, 0.04);
/** A young spruce (species.ts), down on the ground. Its boughs look more to the side: made so small and wide they
 *  would all face up, and be nothing but snow in winter. */
function young(): BufferGeometry {
    const g = speciesModels().spruce.young!.clone(), p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new Vector3();
    g.computeBoundingBox();
    const down = g.boundingBox!.min.y + 0.3;
    for (let i = 0; i < p.count; i++) {
        p.setY(i, p.getY(i) - down);
        v.fromBufferAttribute(n, i);
        v.y *= 0.55;
        v.normalize();
        n.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
}

/** The stump of a felled tree: roots spreading at its foot, moss up one side, the cut gone grey. */
function stump(): BufferGeometry {
    const g = new Geo(), r = rng(68), N = 8, ring = (y: number, rad: number, wild: number, c: (i: number) => Color, up: number) => Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283, d = rad * (1 + (i % 2 ? -wild : wild) + (r() - 0.5) * wild); return g.vert([Math.cos(a) * d, y, Math.sin(a) * d], [Math.cos(a), up, Math.sin(a)], WHITE[0], WHITE[1], c(i)); });
    const side = (i: number) => (i < 2 ? MOSS : GREY), a = ring(-0.04, 0.34, 0.2, (i) => (i < 4 ? MOSS : GREY), 0.5), b = ring(0.12, 0.21, 0.05, side, 0.1), c = ring(0.33, 0.19, 0.03, side, 0);
    for (const [low, high] of [[a, b], [b, c]] as const) for (let i = 0; i < N; i++) { const j = (i + 1) % N; g.idx.push(low[i]!, high[i]!, low[j]!, low[j]!, high[i]!, high[j]!); }
    const cut = ring(0.33, 0.19, 0.03, () => PALE.clone().multiplyScalar(0.75), 9), mid = g.vert([0.02, 0.385, 0], [0, 1, 0], WHITE[0], WHITE[1], PALE);
    for (let i = 0; i < N; i++) g.idx.push(mid, cut[(i + 1) % N]!, cut[i]!);
    return g.geometry();
}

/** A trunk that fell long ago: half sunk, moss along its back, broken short branches, one end thinner. */
function log(): BufferGeometry {
    const g = new Geo(), r = rng(69), N = 7, half = LOG_LONG / 2, at = [-half, -half * 0.35, half * 0.4, half], rad = [1.15, 1.05, 0.9, 0.72].map((k) => k * LOG_R);
    const rings = at.map((x, k) => Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283 + 0.2, up = Math.sin(a), bark = up > 0.45 ? MOSS : GREY; return g.vert([x, rad[k]! * (0.72 + up) , Math.cos(a) * rad[k]! + (k === 1 ? 0.04 : 0)], [0, up, Math.cos(a)], WHITE[0], WHITE[1], bark.clone().multiplyScalar(0.85 + r() * 0.3)); }));
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, p = rings[k]!, q = rings[k + 1]!; g.idx.push(p[i]!, p[j]!, q[i]!, p[j]!, q[j]!, q[i]!); }
    for (const [k, s] of [[0, -1], [3, 1]] as const) {
        const end = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283 + 0.2; return g.vert([at[k]!, rad[k]! * (0.72 + Math.sin(a)), Math.cos(a) * rad[k]!], [s, 0, 0], WHITE[0], WHITE[1], PALE.clone().multiplyScalar(0.7)); });
        for (let i = 1; i < N - 1; i++) g.idx.push(end[0]!, end[i]!, end[i + 1]!);
    }
    for (const [x, a, h] of [[-0.9, 0.5, 0.4], [0.5, -0.7, 0.5], [1.5, 0.3, 0.32]] as const) g.tube([x, LOG_R * 1.2, 0], [x + 0.14, LOG_R * 1.2 + h * Math.cos(a), h * Math.sin(a)], 0.028, 0.012, 3, GREY, WHITE[0], WHITE[0], WHITE[1], WHITE[1]);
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

function pebble() {
    const g = new Geo();
    g.blob([0, .13, 0], [1, .72, .8], 0, .21, rng(83), (ny) => new Color(.13, .115, .09).multiplyScalar(.74 + .5 * ny), WHITE);
    return g.geometry();
}

const blades = LITEST ? 4 : LITE ? 7 : 13;
const BANK_REACH = LITEST ? 16 : 25;
let made: Record<Growth['kind'] | 'stalks' | 'yellow' | 'brown' | 'bare' | 'straw', BufferGeometry> | undefined;

/** Puts a wood's undergrowth in `parent`, by `stand` (trees.ts: instanced, of the crowns' material); what it gives takes it away. `clear`: false where
 *  nothing may stand (a path, a house); asked once for each, when the camera comes near. */
export function buildUndergrowth(t: GenTile, list: readonly Growth[], clear: (x: number, z: number) => boolean, stand: PutStand): (() => void) | null {
    if (!list.length) return null;
    const models = made ??= { berries: berries(), stalks: stalks(), stump: stump(), log: log(), young: young(), rough: rough('green'), yellow: rough('yellow'), brown: rough('brown'), bare: rough(null), sedge: sedge(false, blades), straw: sedge(true, blades), pebble: pebble() }, up = new Vector3(0, 1, 0), m = new Matrix4(), q = new Quaternion(), tilt = new Quaternion(), slope = new Vector3(), p = new Vector3(), sv = new Vector3();
    // (the ferns turn a little before the trees and wither with them; in winter they are gone and the sedge is straw)
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, now = { pebble: models.pebble, berries: leaves < 0.35 ? models.stalks : models.berries, young: models.young, stump: models.stump, log: models.log, rough: leaves < 0.35 ? models.bare : autumn > 0.7 ? models.brown : autumn > 0.15 ? models.yellow : models.rough, sedge: dull > 0.4 ? models.straw : models.sedge };
    const kinds = (['berries', 'rough', 'sedge', 'young', 'stump', 'log', 'pebble'] as const).flatMap((kind) => {
        const own = list.filter((g) => g.kind === kind);
        return own.length ? [{ own, reach: kind === 'pebble' || kind === 'sedge' ? BANK_REACH : REACH, y: own.map((g) => (g.y ?? sampleGrid(t.terrain[0], g.x, g.z)) - 0.03), m: new Float32Array(own.length * 16), c: new Float32Array(own.length * 3).fill(1), order: new Uint16Array(own.length), near: new Uint16Array(own.length), n: 0, /** how far one reaches from its foot (m) */ wide: kind === 'log' ? LOG_LONG * 0.7 : 2, may: new Int8Array(own.length), stand: stand(own.length, now[kind]) }] : [];
    });
    /** Has those in view drawn. */
    const fill = () => {
        for (const k of kinds) {
            let seen = 0;
            for (let j = 0; j < k.n; j++) { const o = k.near[j]! * 16; if (mayBeInView(k.m[o + 12]!, k.m[o + 13]!, k.m[o + 14]!, k.wide)) k.order[seen++] = k.near[j]!; }
            k.stand.set(k.m, k.c, k.order, 0, seen, 0);
        }
    };
    const far = asSeen(t.bounds, REACH, (x, z) => {
        for (const k of kinds) {
            let n = 0;
            k.own.forEach((g, i) => {
                const d = Math.hypot(g.x - x, g.z - z);
                if (d >= k.reach) return;
                if ((k.may[i] ||= clear(g.x, g.z) ? 1 : -1) < 0) return;
                const s = g.s * Math.min(1, (k.reach - d) / GROWS);
                q.setFromAxisAngle(up, g.yaw);
                // (a fallen trunk lies on the slope)
                if (g.kind === 'log') { const at = (x: number, z: number) => sampleGrid(t.terrain[0], x, z); q.premultiply(tilt.setFromUnitVectors(up, slope.set(at(g.x - 2, g.z) - at(g.x + 2, g.z), 4, at(g.x, g.z - 2) - at(g.x, g.z + 2)).normalize())); }
                m.compose(p.set(g.x, k.y[i]!, g.z), q, g.kind === 'young' ? sv.set(s * BUSHY, s, s * BUSHY) : sv.setScalar(s)).toArray(k.m, i * 16);
                k.near[n++] = i;
            });
            k.n = n;
        }
        fill();
    });
    const turned = inView(fill);
    return () => { far(); turned(); };
}
