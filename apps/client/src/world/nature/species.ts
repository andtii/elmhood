// Procedural tree species. Each species has a detailed model (trunk + crown, for trees nearby), a
// coarse one a little way off (the same shape of fewer, larger leaf cards) and a cheap one-mesh
// model for far away. Models are built once at a reference size
// (metres) and instanced with per-tree scale / yaw / tint.
import { BufferGeometry, Color, Vector3 } from 'three';
import { Geo, hsl, type V3 } from './geo.ts';
import { rng } from './rand.ts';
import { BASE, bends, roots } from './roots.ts';
import { BARK_M, barkU, type Bark, type Species } from './placement.ts';

export { SPECIES, type Species } from './placement.ts';

export type Model = {
    trunk: BufferGeometry;       // bark material
    crown: BufferGeometry;       // leaf-card material
    midTrunk: BufferGeometry;    // the same two, coarse
    midCrown: BufferGeometry;
    low: BufferGeometry;         // trunk + crown in one, solid: no leaf cards
    height: number;              // reference height in metres
    thin?: BufferGeometry;       // an oak's crown that has shed every second of its cards (trees.ts)
    young?: BufferGeometry;      // one a metre or two high, as large as the grown one (undergrowth.ts makes it small)
};

// leaf atlas quarters: broad leaves, birch leaves, pine needles (their centres are opaque), a spruce's bough
export const UV_BROAD: [number, number, number, number] = [0, 0, 1 / 4, 1];
export const UV_BIRCH: [number, number, number, number] = [1 / 4, 0, 1 / 2, 1];
/** (a hair inside its cell: a corner on the line between birch and pine counts as leaves, which turn and fall, materials.ts `seasonal`) */
const UV_PINE: [number, number, number, number] = [1 / 2 + 0.002, 0, 3 / 4, 1];
export const CORE_BROAD: [number, number, number, number] = [1 / 8, 0.5, 0.05, 0.2];
/** An oak's are the broad ones, two pictures up: so the shader knows it, for it turns by its own clock (turn.ts). */
const UV_OAK: [number, number, number, number] = [0, 2, 1 / 4, 3], CORE_OAK: [number, number, number, number] = [1 / 8, 2.5, 0.05, 0.2];
const CORE_BIRCH: [number, number, number, number] = [3 / 8, 0.5, 0.05, 0.2];
const CORE_PINE: [number, number, number, number] = [5 / 8, 0.5, 0.04, 0.16];
/** A light spot inside the bough's root, where it is never seen on a tree: for what has colours of its own (undergrowth.ts). */
export const WHITE: [number, number] = [3 / 4 + 0.006, 0.477];
/** The bough lies along its quarter, from the trunk (left) to its tip, opaque along the middle. */
const BOUGH_U0 = 3 / 4, BOUGH_U1 = 1, CORE_SPRUCE: [number, number] = [3 / 4 + 0.08, 0.5];
export const BOUGH = [BOUGH_U0, BOUGH_U1] as const;

/** A coarse crown has one card of a cluster, this much larger. */
const MID_CARD = 1.55;

const BARK = new Color(1, 1, 1);

type CrownSpec = {
    H: number; trunkTop: number; trunkR: number;
    centre: number; rx: number; ry: number;
    clusters: number; cardsPer: number; cardSize: number;
    coreScale: number; uv: typeof UV_BROAD; core: typeof CORE_BROAD;
    branches: number; /** its boughs go out nearly level and bend up */ crooked?: boolean; birch?: boolean; bark: Bark; seed: number;
    /** the far crown's colour: what the leaf cards come to, seen from there */ far: Color;
};

/** Where a far crown's clumps lie and how large they are, in the crown's own radii: x, y, z, out, up. */
const CLUMPS = [[0, 0.12, 0, 0.72, 0.76], [-0.42, -0.24, 0.26, 0.54, 0.46], [0.46, -0.12, 0.18, 0.5, 0.5], [0.04, -0.28, -0.48, 0.5, 0.48]] as const;
const BIRCH_CLUMPS = [[0, 0.32, 0, 0.56, 0.66], [-0.3, -0.12, 0.2, 0.58, 0.46], [0.34, -0.34, -0.18, 0.56, 0.44], [-0.05, -0.6, 0.1, 0.46, 0.4]] as const;
/** And a pine's, in metres from its top. */
const PINE_CLUMPS = [[0.1, 0.87, 0, 1.9, 1.9], [-1.5, 0.82, 0.6, 1.9, 1.0], [1.6, 0.79, -0.3, 2.0, 1.0], [0.1, 0.75, -1.3, 1.9, 0.9]] as const;

/** What a far leafy tree's corner belongs to, in its u: the trunk; the leaves, gone when it is bare; the boughs, there only then (`seasonal`, materials.ts). */
const FAR_TRUNK = 0;
export const FAR_LEAVES = 1, FAR_BOUGHS = 2;

/** A stretch of trunk or bough in bark, whose picture goes on up along it: `from` is how far up (m) it begins. */
function limb(g: Geo, a: V3, b: V3, r0: number, r1: number, seg: number, c: Color, bark: Bark, from: number, cTop?: Color) {
    g.tube(a, b, r0, r1, seg, c, ...barkU(bark), from / BARK_M, (from + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) / BARK_M, cTop);
}
/** A trunk from under the ground up to `b`, damp and dark at its foot, and on to `to`, where it bends at `b`. */
function footed(g: Geo, b: V3, r0: number, r1: number, seg: number, c: Color, bark: Bark, cTop?: Color, on?: { to: V3; r: number; c: Color }) {
    const k = (DAMP_M + 0.3) / (b[1] + 0.3), at: V3 = [b[0] * k, DAMP_M, b[2] * k], r = r0 + (r1 - r0) * k, high = cTop ?? c, there = c.clone().lerp(high, k);
    roots(g, at, r0, r, seg, bark, c.clone().multiplyScalar(0.42), there, Math.round(r0 * 1000));
    bends(g, BASE, [{ p: at, r, c: there, seg }, { p: b, r: r1, c: high, seg }, ...(on ? [{ p: on.to, r: on.r, c: on.c, seg }] : [])], bark, DAMP_M + 0.3);
}
/** So high (m) it is darker. */
const DAMP_M = 0.9;
/** A birch is dark and rough at its foot, white from so high (m). */
const FOOT = new Color(0.1, 0.09, 0.08), FOOT_M = 1.3;

function broadleaf(s: CrownSpec): Model {
    const r = rng(s.seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    const C = new Vector3(0, s.centre, 0);
    const birch = !!s.birch, skin = s.bark;

    // trunk with a little sway, then branches up into the crown
    const lean: V3 = [(r() - 0.5) * 0.25, s.trunkTop, (r() - 0.5) * 0.25];
    const mid: V3 = [lean[0] * 0.4, s.trunkTop * 0.5, lean[2] * 0.4];
    if (birch) {
        const k = FOOT_M / mid[1], up: V3 = [mid[0] * k, FOOT_M, mid[2] * k], at = s.trunkR * (1.15 - 0.3 * k);
        roots(trunk, up, s.trunkR * 1.25, at, 7, skin, FOOT, BARK, s.seed, mid);
        bends(trunk, BASE, [{ p: up, r: at, c: BARK, seg: 7 }, { p: mid, r: s.trunkR * 0.85, c: BARK, seg: 7 }, { p: lean, r: s.trunkR * 0.6, c: BARK, seg: 7 }], skin, FOOT_M + 0.3);
    } else footed(trunk, mid, s.trunkR * 1.15, s.trunkR * 0.85, 7, BARK, skin, undefined, { to: lean, r: s.trunkR * 0.6, c: BARK });
    for (let i = 0; i < s.branches; i++) {
        const a = (i / s.branches) * Math.PI * 2 + r() * 0.8;
        const from: V3 = [lean[0] * 0.8, s.trunkTop * (0.75 + r() * 0.25), lean[2] * 0.8];
        const reach = (0.55 + r() * 0.3) * (s.crooked ? 0.82 : 1);
        const to: V3 = [Math.cos(a) * s.rx * reach, s.centre + (r() * 0.5 + 0.05) * s.ry * (s.birch || s.crooked ? 0.6 : 1), Math.sin(a) * s.rx * reach];
        if (s.crooked) {
            const knee: V3 = [Math.cos(a - 0.35) * s.rx * reach * 0.55, from[1] + (to[1] - from[1]) * 0.36, Math.sin(a - 0.35) * s.rx * reach * 0.55];
            limb(trunk, from, knee, s.trunkR * 0.55, s.trunkR * 0.36, 5, BARK, skin, 0);
            limb(trunk, knee, to, s.trunkR * 0.36, s.trunkR * 0.12, 5, BARK, skin, 2);
        } else limb(trunk, from, to, s.trunkR * 0.45, s.trunkR * 0.12, 5, BARK, skin, 0);
    }
    if (!s.birch) limb(trunk, lean, [lean[0], s.centre + s.ry * 0.6, lean[2]], s.trunkR * 0.6, s.trunkR * 0.15, 5, BARK, skin, lean[1] + 0.3);
    else limb(trunk, lean, [lean[0] * 1.5, s.centre + s.ry * 0.85, lean[2] * 1.5], s.trunkR * 0.6, s.trunkR * 0.12, 5, BARK, skin, lean[1] + 0.3);

    if (birch) {
        limb(midTrunk, [0, -0.3, 0], [0, FOOT_M, 0], s.trunkR * 1.2, s.trunkR, 4, FOOT, skin, 0, BARK);
        limb(midTrunk, [0, FOOT_M, 0], [lean[0], s.centre, lean[2]], s.trunkR, s.trunkR * 0.4, 4, BARK, skin, FOOT_M + 0.3);
    } else limb(midTrunk, [0, -0.3, 0], [lean[0], s.centre, lean[2]], s.trunkR * 1.1, s.trunkR * 0.4, 4, BARK, skin, 0);

    // crown: an inner solid core (fills gaps) + leaf-card clusters near the surface
    const nrm = (p: Vector3) => new Vector3((p.x - C.x) / (s.rx * s.rx), (p.y - C.y) / (s.ry * s.ry) + 0.15 / s.ry, (p.z - C.z) / (s.rx * s.rx)).normalize();
    const shade = (p: Vector3) => {
        const t = Math.max(0, Math.min(1, (p.y - (C.y - s.ry)) / (2 * s.ry)));
        const rad = Math.min(1, Math.hypot((p.x - C.x) / s.rx, (p.y - C.y) / s.ry, (p.z - C.z) / s.rx));
        const k = (0.4 + 0.6 * t) * (0.6 + 0.4 * rad); // darker underneath and deeper inside
        return new Color(k, k, k * 0.95);
    };
    const inner = (ny: number) => { const k = 0.42 + 0.4 * (ny * 0.5 + 0.5); return new Color(k, k, k); };
    crown.leafyBlob([0, s.centre, 0], [s.rx * s.coreScale, s.ry * s.coreScale, s.rx * s.coreScale], 1, 0.2, r,
        inner, s.core, rng(s.seed + 17));
    midCrown.leafyBlob([0, s.centre, 0], [s.rx * s.coreScale * 1.1, s.ry * s.coreScale * 1.1, s.rx * s.coreScale * 1.1], 0, 0.1, rng(s.seed + 7),
        inner, s.core, rng(s.seed + 19));
    // a few lobes make the silhouette lumpy instead of a perfect ellipsoid
    const lobes: { dir: Vector3; k: number }[] = [];
    for (let i = 0; i < 6; i++) lobes.push({ dir: new Vector3(r() - 0.5, r() - 0.35, r() - 0.5).normalize(), k: 0.85 + r() * 0.3 });
    const total = Math.round(s.clusters * 1.35), cards = crown.idx.length;
    for (let i = 0; i < total; i++) {
        const inner = i >= s.clusters; // an inner layer of darker clusters fills the crown
        // points on the ellipsoid, fewer underneath
        let y = r() * 2 - 1;
        if (y < -0.4 && r() < 0.6) y = -y;
        const a = r() * Math.PI * 2, rr = Math.sqrt(1 - y * y);
        const dir = new Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
        let bulge = 0.8;
        for (const l of lobes) bulge = Math.max(bulge, l.k * Math.max(0, dir.dot(l.dir)) ** 3);
        const d = inner ? 0.3 + r() * 0.3 : (0.55 + r() * 0.25) * bulge + 0.12;
        const p = new Vector3(dir.x * s.rx * d, s.centre + dir.y * s.ry * d, dir.z * s.rx * d);
        const out = nrm(p);
        for (let k = 0; k < s.cardsPer; k++) {
            // card plane mostly facing outward, randomly spun
            const n = out.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2.2)).normalize();
            const t1 = new Vector3().crossVectors(n, Math.abs(n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
            const t2 = new Vector3().crossVectors(n, t1);
            const spin = r() * Math.PI * 2, cs = Math.cos(spin), sn = Math.sin(spin);
            const size = s.cardSize * (0.8 + r() * 0.4) / 2;
            const ex = t1.clone().multiplyScalar(cs).addScaledVector(t2, sn).multiplyScalar(size);
            const ey = t2.clone().multiplyScalar(cs).addScaledVector(t1, -sn).multiplyScalar(size * (s.birch ? 1.25 : 1));
            if (s.birch) { // birch leaves hang: keep the texture's "down" pointing down
                ex.set(t1.x, 0, t1.z).normalize().multiplyScalar(size);
                if (ex.lengthSq() < 1e-6) ex.set(size, 0, 0);
                ey.set(0, size * 1.3, 0).addScaledVector(n, 0.2);
            }
            const jitter = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(s.cardSize * 0.35);
            crown.card(p.clone().add(jitter), ex, ey, s.uv, nrm, shade);
            if (!k) midCrown.card(p.clone().add(jitter), ex.multiplyScalar(MID_CARD), ey.multiplyScalar(MID_CARD), s.uv, nrm, shade);
        }
    }

    const full = crown.geometry();
    let thin: BufferGeometry | undefined;
    if (s.uv === UV_OAK) {
        thin = new BufferGeometry();
        for (const [name, a] of Object.entries(full.attributes)) thin.setAttribute(name, a);
        thin.setIndex(crown.idx.filter((_, i) => i < cards || Math.floor((i - cards) / 6) % 2 === 0));
    }

    // distant model: a few solid clumps, so that a wood far off is no row of balls. No leaf cards: what is cut out of a picture costs a tablet
    // far more than its triangles
    const lr = rng(s.seed + 99), bark = s.birch ? new Color(0.55, 0.55, 0.52) : new Color(0.12, 0.09, 0.07), bough = new Color(0.16, 0.125, 0.105), v = s.uv === UV_OAK ? 1 : 0;   // (v: an oak's, as in its cards)
    low.tube([0, -0.3, 0], [0, s.centre, 0], s.trunkR, s.trunkR * 0.6, 3, bark, FAR_TRUNK, FAR_TRUNK);
    for (const [i, [x, y, z, w, h]] of (s.birch ? BIRCH_CLUMPS : CLUMPS).entries()) {
        const tone = 0.92 + lr() * 0.16;
        low.blob([x * s.rx, s.centre + y * s.ry, z * s.rx], [w * s.rx, h * s.ry, w * s.rx], i ? -1 : 0, 0.2, lr,
            (ny) => s.far.clone().multiplyScalar(tone * (0.8 + 0.3 * (y + ny * h)) * (0.85 + lr() * 0.3)), [FAR_LEAVES, v]);
    }
    // the same tree bare: thin boughs, a leaf of two triangles each
    for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + lr(), up = i / 8, out = s.rx * (0.95 - 0.6 * up) * (0.8 + lr() * 0.25), x = Math.cos(a), z = Math.sin(a), k = low.count;
        const y0 = s.trunkTop + (s.centre - s.trunkTop) * up * 0.9, y1 = s.centre + s.ry * (-0.25 + 1.15 * up), w = 0.2;
        const n: V3 = [x, 0.4, z];
        for (const p of [[-z * w, y0, x * w], [z * w, y0 + w, -x * w], [x * out, y1, z * out]] as V3[]) low.vert(p, n, FAR_BOUGHS, v, bough);
        low.idx.push(k, k + 1, k + 2, k, k + 2, k + 1);
    }
    return { trunk: trunk.geometry(), crown: full, thin, midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: s.H };
}

function spruce(seed: number): Model {
    const H = 17, r = rng(seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    footed(trunk, [0, H * 0.9, 0], 0.32, 0.06, 6, BARK, 'scales');
    limb(midTrunk, [0, -0.3, 0], [0, H * 0.5, 0], 0.32, 0.16, 3, BARK, 'scales', 0);
    const base = H * 0.1, R0 = H * 0.21;
    const dark = hsl(0.35, 0.4, 0.09), light = hsl(0.3, 0.35, 0.2);
    /** how far out the crown goes, f of the way from its foot (0) to the top (1): a little less lowest down */
    const out = (f: number) => (R0 * Math.pow(1 - f, 0.85) + 0.2) * (f < 0.08 ? 0.86 : 1);
    const grey = (k: number) => new Color(k, k, k);
    /** A bough: a ridge out from the trunk, sinking and lifted a little at its tip, its twigs hanging down on both sides. */
    const bough = (g: Geo, a: number, y: number, R: number, wide: number, f: number, sink: number) => {
        const cs = Math.cos(a), sn = Math.sin(a), lit = 0.75 + 0.25 * f;
        const root: V3 = [cs * R * 0.06, y + R * 0.2, sn * R * 0.06], tip: V3 = [cs * R, y - R * (sink - 0.3 * f), sn * R];
        const at = (t: number, side: number, drop: number): V3 => [root[0] + (tip[0] - root[0]) * t - sn * side, root[1] + (tip[1] - root[1]) * t - drop, root[2] + (tip[2] - root[2]) * t + cs * side];
        // (each side is cut as the picture of it goes, four corners where it is widest and where it ends: next to nothing see-through is drawn)
        for (const s of [-1, 1]) {
            const k = g.count;
            for (const [t, v] of [[0, 0], [1, 0], [0.62, 0.48], [0, 0.36]] as const) {
                // (snow lies where a normal points up: along the ridge, not on what hangs)
                g.vert(at(t, s * v * 2 * wide, v * 1.9 * wide), [cs - sn * s * v, 0.85 - 1.66 * v, sn + cs * s * v], BOUGH_U0 + (BOUGH_U1 - BOUGH_U0) * t, 0.5 + s * v, grey((0.5 + 0.85 * t + 0.3 * v) * lit));
            }
            g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
    };
    /** The dark inside of the crown: what is behind isn't seen through it. In shade, with little of the snow. */
    const inside = (g: Geo, n: number, k: number) => {
        const top = g.vert([0, H * 0.97, 0], [0, 0.44, 0.9], ...CORE_SPRUCE, grey(0.9)), first = g.count;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.vert([Math.cos(a) * R0 * k, base + 0.5, Math.sin(a) * R0 * k], [Math.cos(a) * 0.9, 0.44, Math.sin(a) * 0.9], ...CORE_SPRUCE, grey(0.75)); }
        for (let i = 0; i < n; i++) g.idx.push(top, first + ((i + 1) % n), first + i);
    };
    /** The leader: `n` leaves standing up through each other. */
    const leader = (g: Geo, n: number) => {
        for (let i = 0; i < n; i++) {
            const a = 0.4 + (i / n) * Math.PI, k = g.count, w = 0.36, y0 = H - 1.7, x = Math.cos(a), z = Math.sin(a);
            for (const [s, y, u] of [[-1, y0, BOUGH_U0 + 0.06], [-1, H + 0.25, BOUGH_U1], [1, H + 0.25, BOUGH_U1], [1, y0, BOUGH_U0 + 0.06]] as const) g.vert([x * w * s, y, z * w * s], [x * s, 0.4, z * s], u, s < 0 ? 0.15 : 0.85, grey(1.3));
            g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
    };
    inside(crown, 7, 0.4);
    const tiers = 14;
    for (let t = 0; t < tiers; t++) {
        const f = Math.pow(t / tiers, 0.92), n = Math.max(4, Math.round(7 * (1 - 0.5 * f))), turn = r() * 6.28;
        for (let i = 0; i < n; i++) {
            const ff = Math.max(0.01, Math.min(0.97, f + (r() - 0.5) * 0.7 / tiers)), R = out(ff) * (0.82 + r() * 0.36);
            bough(crown, turn + ((i + (r() - 0.5) * 0.5) / n) * Math.PI * 2, base + (H - base) * ff + R * 0.12, R, 0.5 * R + 0.16, ff, 0.1 + r() * 0.22);
        }
    }
    leader(crown, 2);
    /** `tiers` skirts of boughs side by side, `most` in each (fewer in the upper half), a triangle each: a spruce farther off, and, so much
     *  shorter (`k`) and darker (`tone`), what one sees between the boughs of a near one. */
    const skirts = (g: Geo, rnd: () => number, tiers: number, most: number, k = 1, tone = 1) => {
        for (let t = 0; t < tiers; t++) {
            const f = t / tiers, y = base + (H - base) * f, R = out(f) * 1.08 * k, n = f < 0.5 ? most : Math.round(most * 0.7), turn = rnd() * 6.28, lit = (0.75 + 0.25 * f) * tone, high = Math.min(H, y + (H - base) * 1.5 / tiers);
            for (let i = 0; i < n; i++) {
                const a = turn + (i / n) * Math.PI * 2, half = Math.PI / n * 1.12, far = R * (0.88 + rnd() * 0.2) / Math.cos(half), first = g.count;
                g.vert([0, high, 0], [Math.cos(a), 0.9, Math.sin(a)], BOUGH_U0 + 0.02, 0.5, grey(0.65 * lit));
                for (const s of [-1, 1]) g.vert([Math.cos(a + s * half) * far, y - 0.12 * R, Math.sin(a + s * half) * far], [Math.cos(a + s * half), 0.32, Math.sin(a + s * half)], BOUGH_U1, 0.5 + 0.5 * s, grey(1.3 * lit));
                g.idx.push(first, first + 2, first + 1);
            }
        }
    };
    skirts(crown, rng(seed + 11), 8, 7, 0.8, 0.8);
    inside(midCrown, 5, 0.5);
    skirts(midCrown, rng(seed + 9), 7, 10);
    leader(midCrown, 1);
    // (a young one's boughs are more and smaller: its picture of a bough would else be as large as on a grown tree)
    const young = new Geo();
    inside(young, 5, 0.42);
    skirts(young, rng(seed + 21), 10, 15);
    leader(young, 1);
    low.tube([0, -0.3, 0], [0, H * 0.15, 0], 0.32, 0.25, 3, new Color(0.1, 0.07, 0.05));
    const lowR = rng(seed + 5);
    for (const [y0, y1, R] of [[base, H * 0.56, R0], [H * 0.32, H * 0.8, R0 * 0.78], [H * 0.6, H, R0 * 0.5]] as const) {
        const ap = low.vert([0, y1, 0], [0, 1, 0], 0, 0, dark.clone().lerp(light, 0.2)), f = low.count, turn = lowR() * 6;
        for (let i = 0; i < 6; i++) {
            const a = turn + (i / 6) * Math.PI * 2, tip = i % 2 === 0, rr = R * (tip ? 1.02 + lowR() * 0.2 : 0.8);
            low.vert([Math.cos(a) * rr, y0 - (tip ? 0.5 : -0.4), Math.sin(a) * rr], [Math.cos(a), 0.5, Math.sin(a)], 0, 0, dark.clone().lerp(light, tip ? 0.45 : 0));
        }
        for (let i = 0; i < 6; i++) low.idx.push(ap, f + ((i + 1) % 6), f + i);
    }
    return { trunk: trunk.geometry(), crown: crown.geometry(), midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: H, young: young.geometry() };
}

function pine(seed: number): Model {
    const H = 17, r = rng(seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    const top: V3 = [(r() - 0.5) * 0.8, H * 0.82, (r() - 0.5) * 0.8];
    // grey bark low, orange-brown "fox" bark higher up
    footed(trunk, [top[0] * 0.4, H * 0.4, top[2] * 0.4], 0.3, 0.2, 6, new Color(0.75, 0.68, 0.62), 'plates', new Color(1.5, 0.8, 0.45), { to: top, r: 0.09, c: new Color(1.6, 0.85, 0.45) });
    limb(midTrunk, [0, -0.3, 0], top, 0.28, 0.09, 4, new Color(0.75, 0.68, 0.62), 'plates', 0, new Color(1.6, 0.85, 0.45));
    const clumps = 12, inner = (ny: number) => { const k = 0.62 + 0.3 * Math.max(0, ny) - 0.12 * Math.min(0, ny); return new Color(k, k, k); };   // (in shade, but not black against the sky: its underside has the least light from all round, so its own colour gives some back)
    for (let i = 0; i < clumps; i++) {
        const f = i / (clumps - 1);                       // 0 = lowest clump, 1 = leader
        const a = r() * Math.PI * 2, d = (1 - f) * (1.4 + r() * 1.6) + 0.2;
        const y = H * (0.66 + f * 0.3) + (r() - 0.5) * 0.8;
        const c: V3 = [top[0] + Math.cos(a) * d, y, top[2] + Math.sin(a) * d];
        const rad = 0.8 + r() * 0.7 + (1 - f) * 0.4;
        if (d > 0.6) limb(trunk, [top[0] * 0.9, y - 0.8, top[2] * 0.9], c, 0.08, 0.04, 4, new Color(1.4, 0.8, 0.5), 'plates', 0);
        // a needle-tuft clump: dark core + a few mostly flat cards
        const C = new Vector3(...c);
        crown.leafyBlob(c, [rad * 0.75, rad * 0.4, rad * 0.75], 0, 0.3, r, inner, CORE_PINE, rng(seed + 40 + i));
        if (i % 2) midCrown.leafyBlob(c, [rad * 0.85, rad * 0.45, rad * 0.85], 0, 0.1, rng(seed + 20 + i), inner, CORE_PINE, rng(seed + 60 + i));
        const nrm = (p: Vector3) => p.clone().sub(C).divideScalar(rad).add(new Vector3(0, 0.9, 0)).normalize();
        const shade = (p: Vector3) => { const k = 1.15 + 0.4 * Math.max(-0.5, Math.min(1, (p.y - C.y) / rad)); return new Color(k, k, k); };
        for (let k = 0; k < 5; k++) {
            const flat = k < 3;
            const tilt = flat ? r() * 0.7 : 1.35 + r() * 0.2, az = r() * Math.PI * 2;
            const n = new Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
            const t1 = new Vector3().crossVectors(n, Math.abs(n.y) < 0.95 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
            const t2 = new Vector3().crossVectors(n, t1);
            const size = rad * (flat ? 1.25 : 1.0) * (0.85 + r() * 0.3);
            const off = new Vector3((r() - 0.5) * rad * 0.6, (r() - 0.5) * rad * 0.3, (r() - 0.5) * rad * 0.6);
            crown.card(C.clone().add(off), t1.multiplyScalar(size), t2.multiplyScalar(size), UV_PINE, nrm, shade);
            if (k % 2 === 0) midCrown.card(C.clone().add(off), t1.multiplyScalar(1.3), t2.multiplyScalar(1.3), UV_PINE, nrm, shade);
        }
    }
    low.tube([0, -0.3, 0], top, 0.28, 0.1, 3, new Color(0.13, 0.085, 0.055), 0, 0, 0, 0, new Color(0.24, 0.11, 0.05));
    const far = rng(seed + 3), needles = hsl(0.31, 0.38, 0.13);
    for (const [i, [x, y, z, w, h]] of PINE_CLUMPS.entries()) low.blob([top[0] + x, H * y, top[2] + z], [w, h, w], i ? -1 : 0, 0.18, far,
        (ny) => needles.clone().multiplyScalar((0.95 + 0.3 * ny) * (0.85 + far() * 0.3)));
    return { trunk: trunk.geometry(), crown: crown.geometry(), midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: H };
}

let models: Record<Species, Model> | undefined;
export function speciesModels(): Record<Species, Model> {
    return models ??= {
        // small-leaved linden: tall, dense, ovate crown (the classic Swedish street tree)
        linden: broadleaf({ H: 12, trunkTop: 3.6, trunkR: 0.26, centre: 7.4, rx: 3.9, ry: 4.4, clusters: 26, cardsPer: 3, cardSize: 3.0,
            coreScale: 0.62, uv: UV_BROAD, core: CORE_BROAD, branches: 5, bark: 'ridges', seed: 101, far: hsl(0.275, 0.62, 0.13) }),
        // oak: a stout trunk that soon parts in crooked boughs, a low crown wider than it is high, in clumps with gaps between
        oak: broadleaf({ H: 11, trunkTop: 2.5, trunkR: 0.42, centre: 6.5, rx: 5.6, ry: 3.9, clusters: 32, cardsPer: 3, cardSize: 2.9,
            coreScale: 0.55, uv: UV_OAK, core: CORE_OAK, branches: 6, crooked: true, bark: 'plates', seed: 606, far: hsl(0.262, 0.6, 0.105) }),
        // maple: broader, rounder crown
        maple: broadleaf({ H: 11, trunkTop: 3.0, trunkR: 0.28, centre: 6.6, rx: 4.6, ry: 3.8, clusters: 28, cardsPer: 3, cardSize: 3.1,
            coreScale: 0.62, uv: UV_BROAD, core: CORE_BROAD, branches: 6, bark: 'ridges', seed: 202, far: hsl(0.28, 0.62, 0.12) }),
        // birch: white trunk visible high up, narrow airy crown of hanging twigs
        birch: broadleaf({ H: 14, trunkTop: 7.5, trunkR: 0.17, centre: 9.2, rx: 2.6, ry: 4.2, clusters: 18, cardsPer: 2, cardSize: 2.5,
            coreScale: 0.42, uv: UV_BIRCH, core: CORE_BIRCH, branches: 4, birch: true, bark: 'birch', seed: 303, far: hsl(0.235, 0.55, 0.17) }),
        spruce: spruce(404),
        pine: pine(505),
    };
}
