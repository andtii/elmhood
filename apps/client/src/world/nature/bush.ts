// A garden's bush: a crown of the trees' leaves down to the ground, a metre high, so it turns, falls and is snowed on as they are.
// In full near by, and as a few solid lumps farther off, as the far trees (species.ts). Its flowers are a model of their own, for a
// colour of their own.
import { Color, Vector3, type BufferGeometry } from 'three';
import { Geo, hsl, type V3 } from './geo.ts';
import { rng } from './rand.ts';
import { CORE_BROAD, FAR_BOUGHS, FAR_LEAVES, UV_BROAD, WHITE } from './species.ts';

/** How high the model is and how far out it goes (m), and its middle. */
export const BUSH = { high: 0.95, wide: 0.62 };
const MID = 0.36, RX = 0.5, RY = 0.5;

/** A leafy lump stands out here and there: how far out the leaves go some way. */
const lumps = (() => { const r = rng(909); return Array.from({ length: 6 }, (_, i) => ({ dir: new Vector3(Math.cos(i * 1.05 + r()), r() * 1.1 - 0.15, Math.sin(i * 1.05 + r())).normalize(), k: 0.92 + r() * 0.3 })); })();
const reachOf = (dir: Vector3) => lumps.reduce((m, l) => Math.max(m, l.k * Math.max(0, dir.dot(l.dir)) ** 3), 0.8);

function near(): BufferGeometry {
    const g = new Geo(), r = rng(910);
    g.blob([0, MID - 0.06, 0], [RX * 0.74, RY * 0.78, RX * 0.74], 0, 0.15, r, (ny) => { const k = 0.4 + 0.4 * (ny * 0.5 + 0.5); return new Color(k, k, k); }, CORE_BROAD);
    const nrm = (p: Vector3) => new Vector3(p.x / RX, (p.y - MID) / RY + 0.35, p.z / RX).normalize();
    const shade = (p: Vector3) => { const t = Math.max(0, Math.min(1, p.y / BUSH.high)), k = 0.55 + 0.6 * t; return new Color(k, k, k * 0.95); };
    const CARDS = 22, SPRIGS = 9;
    for (let i = 0; i < CARDS; i++) {
        // all round it, from the ground up: evenly, by the golden angle
        const y = -0.75 + 1.7 * ((i + 0.5) / CARDS), a = i * 2.4 + r() * 0.5, out = Math.sqrt(Math.max(0, 1 - y * y)), dir = new Vector3(Math.cos(a) * out, y, Math.sin(a) * out), k = 0.72 * reachOf(dir), foot = y < 0 ? Math.min(1.45, 0.95 / out) : 1;   // (it stands broad on the ground)
        const p = new Vector3(dir.x * RX * k * foot, Math.max(0.12, MID + dir.y * RY * k), dir.z * RX * k * foot), n = dir.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5)).normalize();
        const t1 = new Vector3().crossVectors(n, Math.abs(n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize(), t2 = new Vector3().crossVectors(n, t1), spin = r() * 6.28, size = 0.21 + r() * 0.08;
        g.card(p, t1.clone().multiplyScalar(Math.cos(spin) * size).addScaledVector(t2, Math.sin(spin) * size), t2.clone().multiplyScalar(Math.cos(spin) * size).addScaledVector(t1, -Math.sin(spin) * size), UV_BROAD, nrm, shade);
    }
    // sprigs that stand up out of it, so that its outline is leaves and not a ball
    for (let i = 0; i < SPRIGS; i++) {
        const a = i * 2.4 + 1.1 + r() * 0.6, out = 0.12 + 0.75 * ((i + 0.5) / SPRIGS), y = Math.sqrt(1 - out * out), rise = new Vector3(Math.cos(a) * out * 0.8, 0.9, Math.sin(a) * out * 0.8).normalize(), side = new Vector3(-Math.sin(a + r()), 0, Math.cos(a + r())), size = 0.15 + r() * 0.05;
        g.card(new Vector3(Math.cos(a) * out * RX * 0.85, MID + y * RY * (0.7 + r() * 0.16), Math.sin(a) * out * RX * 0.85), side.multiplyScalar(size), rise.multiplyScalar(size), UV_BROAD, nrm, shade);
    }
    return g.geometry();
}

/** Lumps of leaves; and bare, some boughs from the ground (which of the two has any size is the season's: materials.ts `seasonal`). */
function low(): BufferGeometry {
    const g = new Geo(), r = rng(911), leaf = hsl(0.27, 0.6, 0.16), bough = new Color(0.16, 0.125, 0.105);
    for (const [x, y, z, w, h, d] of [[0, MID, 0, RX * 0.95, RY * 1.02, 0], [0.2, 0.2, 0.12, 0.32, 0.3, -1], [-0.18, 0.22, 0.18, 0.31, 0.32, -1], [-0.05, 0.2, -0.24, 0.32, 0.32, -1]] as const) {
        const tone = 0.9 + r() * 0.2;
        g.blob([x, y, z], [w, h, w], d, 0.16, r, (ny) => leaf.clone().multiplyScalar(tone * (0.45 + 0.75 * Math.max(0, Math.min(1, (y + ny * h) / BUSH.high)))), [FAR_LEAVES, 0]);
    }
    for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + r(), x = Math.cos(a), z = Math.sin(a), out = 0.12 + r() * 0.36, w = 0.018, k = g.count;
        for (const p of [[-z * w, 0, x * w], [z * w, 0, -x * w], [x * out, BUSH.high * (0.65 + r() * 0.3), z * out]] as V3[]) g.vert(p, [x, 0.5, z], FAR_BOUGHS, 0, bough);
        g.idx.push(k, k + 1, k + 2, k, k + 2, k + 1);
    }
    return g.geometry();
}

/** A bush without its leaves, near by: thin boughs from the ground up, each branching once, white-brown to be coloured, and the leaves it shed in a low heap round
 *  its foot. (All of it the bare boughs of a far tree to the material, which shows them only when the leaves have gone.) */
function twigs(): BufferGeometry {
    const g = new Geo(), r = rng(913), MAINS = 13;
    const strip = (a: Vector3, b: Vector3, w0: number, w1: number, tone: number, up: number) => {
        // turned a way of its own, so that some are seen broad from every side; snow lies on what faces `up`
        const along = b.clone().sub(a).normalize(), side = new Vector3().crossVectors(along, new Vector3(r() - 0.5, 0.1, r() - 0.5).normalize()).normalize(), k = g.count, flat = Math.sqrt(1 - up * up) / (Math.hypot(along.x, along.z) + 1e-6), n: V3 = [along.x * flat, up, along.z * flat];
        for (const [p, w, s] of [[a, w0, -1], [a, w0, 1], [b, w1, -1], [b, w1, 1]] as const) g.vert([p.x + side.x * w * s, p.y + side.y * w * s, p.z + side.z * w * s], n, FAR_BOUGHS, 0, new Color(tone, tone, tone));
        g.idx.push(k, k + 1, k + 3); if (w1 > 0.002) g.idx.push(k, k + 3, k + 2);
    };
    for (let i = 0; i < MAINS; i++) {
        const a = i * 2.4 + r() * 0.5, out = 0.1 + 0.4 * Math.sqrt((i + 0.5) / MAINS), cs = Math.cos(a), sn = Math.sin(a), tone = 0.75 + r() * 0.5, y = BUSH.high * (0.36 + r() * 0.18);
        const foot = new Vector3(cs * 0.09, -0.02, sn * 0.09), fork = new Vector3(cs * out * 0.62, y, sn * out * 0.62);
        strip(foot, fork, 0.017, 0.012, tone, 0.15);
        for (const s of [-1, 1]) {
            const b = a + s * (0.35 + r() * 0.5), far = out * (0.95 + r() * 0.25);
            strip(fork, new Vector3(Math.cos(b) * far, Math.min(BUSH.high * 1.05, y + BUSH.high * (0.3 + r() * 0.3)), Math.sin(b) * far), 0.012, 0, tone * 1.15, 0.5);
        }
    }
    const top = g.vert([0, 0.07, 0], [0, 1, 0], FAR_BOUGHS, 0, new Color(0.7, 0.7, 0.7)), first = g.count;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, d = 0.36 + r() * 0.12; g.vert([Math.cos(a) * d, -0.03, Math.sin(a) * d], [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], FAR_BOUGHS, 0, new Color(0.55, 0.55, 0.55)); }
    for (let i = 0; i < 7; i++) g.idx.push(top, first + ((i + 1) % 7), first + i);
    return g.geometry();
}

/** Clusters of small flowers over its leaves, white, for a bush's own colour to be laid on. */
/** `n` flowers over it, `big` times as large as a shrub's: many and large for a plant that is mostly flowers, and small itself. */
function bloom(n: number, big: number): BufferGeometry {
    const g = new Geo(), r = rng(912), white = new Color(1, 1, 1);
    for (let i = 0; i < n; i++) {
        const y = 0.05 + 0.9 * ((i + 0.5) / n), a = i * 2.4 + 0.7, out = Math.sqrt(1 - y * y), dir = new Vector3(Math.cos(a) * out, y, Math.sin(a) * out), k = 0.98 * reachOf(dir), c = new Vector3(dir.x * RX * k, MID + dir.y * RY * k, dir.z * RX * k);
        const t1 = new Vector3().crossVectors(dir, new Vector3(0, 1, 0)).normalize(), t2 = new Vector3().crossVectors(dir, t1), size = (0.032 + r() * 0.018) * big, first = g.count;
        for (let q = 0; q < 5; q++) { const b = (q / 5) * 6.283 + a; g.vert(c.clone().addScaledVector(t1, Math.cos(b) * size).addScaledVector(t2, Math.sin(b) * size), dir, WHITE[0], WHITE[1], white); }
        for (const q of [1, 2, 3]) g.idx.push(first, first + q, first + q + 1);
    }
    return g.geometry();
}

export type BushModels = Record<'near' | 'low' | 'twigs' | 'bloom' | 'full', BufferGeometry>;
let models: BushModels | undefined;
export const bushModels = (): BushModels => (models ??= { near: near(), low: low(), twigs: twigs(), bloom: bloom(16, 1), full: bloom(42, 1.9) });

/** The colours its flowers have (linear). */
const BLOOMS = [[0.7, 0.07, 0.24], [0.8, 0.55, 0.05], [0.26, 0.1, 0.48], [0.8, 0.8, 0.86], [0.6, 0.03, 0.08]] as const;
/** One bush: where, its yaw, how many times its model, and its own number, 0..1. */
export type BushAt = { x: number; y: number; z: number; yaw: number; s: number; v: number; /** it is mostly flowers */ full?: boolean; /** how high it is (m), where that was said */ high?: number; /** the colour of its flowers (linear), where that was said */ bloom?: readonly [number, number, number] };
/** Its leaves' colour (sRGB HSL, as a tree's tint), its boughs' and its flowers' if it has any, and its own shape: times the model's width, and its height. */
export function bushLook(v: number): { hsl: [number, number, number]; wide: number; high: number; /** its boughs' colour (linear): brown, or red as a dogwood's */ bough: readonly [number, number, number]; bloom: readonly [number, number, number] | null } {
    const r = rng(Math.floor(v * 1e6) + 5);
    const tint: [number, number, number] = [0.2 + r() * 0.1, 0.28 + r() * 0.2, 0.6 + r() * 0.2], bloom = v > 0.55 ? BLOOMS[Math.floor(r() * BLOOMS.length)]! : null, low = r();   // (a low one spreads)
    const wide = 0.85 + low * 0.4, high = 1.2 - low * 0.4 + r() * 0.12, red = r();
    return { hsl: tint, wide, high, bough: red < 0.25 ? [0.3, 0.07, 0.045] : [0.17 + 0.1 * red, 0.115 + 0.055 * red, 0.075 + 0.02 * red], bloom };
}
