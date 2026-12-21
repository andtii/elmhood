// Procedural tree species. Each species has a detailed model (trunk + crown, for trees nearby), a
// coarse one a little way off (the same shape of fewer, larger leaf cards) and a cheap one-mesh
// model for far away. Models are built once at a reference size
// (metres) and instanced with per-tree scale / yaw / tint.
import { Color, Vector3, type BufferGeometry } from 'three';
import { Geo, hsl, type V3 } from './geo.ts';
import { rng } from './rand.ts';
import type { Species } from './placement.ts';

export { SPECIES, type Species } from './placement.ts';

export type Model = {
    trunk: BufferGeometry;       // bark material
    crown: BufferGeometry;       // leaf-card material (broadleaf) or solid conifer material
    crownKind: 'cards' | 'solid';
    midTrunk: BufferGeometry;    // the same two, coarse
    midCrown: BufferGeometry;
    low: BufferGeometry;         // solid material, trunk + crown in one
    height: number;              // reference height in metres
};

// leaf atlas thirds: broad leaves, birch leaves, pine needles; centres are opaque
const UV_BROAD: [number, number, number, number] = [0.0, 0.0, 1 / 3, 1.0];
const UV_BIRCH: [number, number, number, number] = [1 / 3, 0.0, 2 / 3, 1.0];
const UV_PINE: [number, number, number, number] = [2 / 3, 0.0, 1, 1.0];
const CORE_BROAD: [number, number, number, number] = [1 / 6, 0.5, 0.045, 0.15];
const CORE_BIRCH: [number, number, number, number] = [0.5, 0.5, 0.045, 0.15];
const CORE_PINE: [number, number] = [5 / 6, 0.5];

/** A coarse crown has one card of a cluster, this much larger. */
const MID_CARD = 1.55;

const BARK = new Color(1, 1, 1);

type CrownSpec = {
    H: number; trunkTop: number; trunkR: number;
    centre: number; rx: number; ry: number;
    clusters: number; cardsPer: number; cardSize: number;
    coreScale: number; uv: typeof UV_BROAD; core: typeof CORE_BROAD;
    branches: number; birch?: boolean; seed: number;
    lowCol: Color;
};

function broadleaf(s: CrownSpec): Model {
    const r = rng(s.seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    const C = new Vector3(0, s.centre, 0);
    const u0 = s.birch ? 0.5 : 0, u1 = s.birch ? 1 : 0.5;

    // trunk with a little sway, then branches up into the crown
    const lean: V3 = [(r() - 0.5) * 0.25, s.trunkTop, (r() - 0.5) * 0.25];
    const mid: V3 = [lean[0] * 0.4, s.trunkTop * 0.5, lean[2] * 0.4];
    trunk.tube([0, -0.3, 0], mid, s.trunkR * 1.15, s.trunkR * 0.85, 7, BARK, u0, u1, 0, 0.5);
    trunk.tube(mid, lean, s.trunkR * 0.85, s.trunkR * 0.6, 7, BARK, u0, u1, 0.5, 1);
    for (let i = 0; i < s.branches; i++) {
        const a = (i / s.branches) * Math.PI * 2 + r() * 0.8;
        const from: V3 = [lean[0] * 0.8, s.trunkTop * (0.75 + r() * 0.25), lean[2] * 0.8];
        const reach = 0.55 + r() * 0.3;
        const to: V3 = [Math.cos(a) * s.rx * reach, s.centre + (r() * 0.5 + 0.05) * s.ry * (s.birch ? 0.6 : 1), Math.sin(a) * s.rx * reach];
        trunk.tube(from, to, s.trunkR * 0.45, s.trunkR * 0.12, 5, BARK, u0, u1, 0.6, 1);
    }
    if (!s.birch) trunk.tube(lean, [lean[0], s.centre + s.ry * 0.6, lean[2]], s.trunkR * 0.6, s.trunkR * 0.15, 5, BARK, u0, u1, 0.7, 1);
    else trunk.tube(lean, [lean[0] * 1.5, s.centre + s.ry * 0.85, lean[2] * 1.5], s.trunkR * 0.6, s.trunkR * 0.12, 5, BARK, u0, u1, 0.7, 1);

    midTrunk.tube([0, -0.3, 0], [lean[0], s.centre, lean[2]], s.trunkR * 1.1, s.trunkR * 0.4, 4, BARK, u0, u1, 0, 1);

    // crown: an inner solid core (fills gaps) + leaf-card clusters near the surface
    const nrm = (p: Vector3) => new Vector3((p.x - C.x) / (s.rx * s.rx), (p.y - C.y) / (s.ry * s.ry) + 0.15 / s.ry, (p.z - C.z) / (s.rx * s.rx)).normalize();
    const shade = (p: Vector3) => {
        const t = Math.max(0, Math.min(1, (p.y - (C.y - s.ry)) / (2 * s.ry)));
        const rad = Math.min(1, Math.hypot((p.x - C.x) / s.rx, (p.y - C.y) / s.ry, (p.z - C.z) / s.rx));
        const k = (0.4 + 0.6 * t) * (0.6 + 0.4 * rad); // darker underneath and deeper inside
        return new Color(k, k, k * 0.95);
    };
    crown.blob([0, s.centre, 0], [s.rx * s.coreScale, s.ry * s.coreScale, s.rx * s.coreScale], 1, 0.2, r,
        (ny) => { const k = 0.3 + 0.25 * (ny * 0.5 + 0.5); return new Color(k, k, k); }, s.core);
    midCrown.blob([0, s.centre, 0], [s.rx * s.coreScale * 1.1, s.ry * s.coreScale * 1.1, s.rx * s.coreScale * 1.1], 0, 0.1, rng(s.seed + 7),
        (ny) => { const k = 0.3 + 0.25 * (ny * 0.5 + 0.5); return new Color(k, k, k); }, s.core);
    // a few lobes make the silhouette lumpy instead of a perfect ellipsoid
    const lobes: { dir: Vector3; k: number }[] = [];
    for (let i = 0; i < 6; i++) lobes.push({ dir: new Vector3(r() - 0.5, r() - 0.35, r() - 0.5).normalize(), k: 0.85 + r() * 0.3 });
    const total = Math.round(s.clusters * 1.35);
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
            const n = out.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.4)).normalize();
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

    // distant model: a lumpy ellipsoid on a stick
    const lr = rng(s.seed + 99);
    low.tube([0, -0.3, 0], [0, s.centre, 0], s.trunkR, s.trunkR * 0.6, 5, s.birch ? new Color(0.75, 0.75, 0.72) : new Color(0.12, 0.09, 0.07));
    low.blob([0, s.centre, 0], [s.rx * 0.92, s.ry * 0.92, s.rx * 0.92], 1, 0.12, lr,
        (ny) => { const k = 0.6 + 0.4 * (ny * 0.5 + 0.5); return s.lowCol.clone().multiplyScalar(k); });
    return { trunk: trunk.geometry(), crown: crown.geometry(), crownKind: 'cards', midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: s.H };
}

/** A spruce's height, and its crown of cones (world/seeThrough.ts folds it away when it is in the way). */
const SPRUCE_H = 17;
export const SPRUCE_CROWN = { from: SPRUCE_H * 0.1, to: SPRUCE_H, r: SPRUCE_H * 0.21 * 1.15 + 0.25 };
/** Every species' trunk, as wide as its foot (0.32 m) all the way up, to the top of the tallest. */
export const TRUNK = { from: -0.3, to: 18, r: 0.1 };

function spruce(seed: number): Model {
    const H = SPRUCE_H, r = rng(seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    trunk.tube([0, -0.3, 0], [0, H * 0.9, 0], 0.32, 0.06, 6, BARK, 0, 0.5, 0, 1);
    midTrunk.tube([0, -0.3, 0], [0, H * 0.5, 0], 0.32, 0.16, 4, BARK, 0, 0.5, 0, 0.6);
    const tiers = 10, base = H * 0.1, R0 = H * 0.21;
    const dark = hsl(0.35, 0.4, 0.09), light = hsl(0.3, 0.35, 0.2);
    const ring = 9;
    for (let t = 0; t < tiers; t++) {
        const f0 = t / tiers, f1 = (t + 1.9) / tiers; // tiers overlap
        const yb = base + (H - base) * f0, yt = Math.min(H, base + (H - base) * f1);
        const R = R0 * Math.pow(1 - f0, 0.9) + 0.25;
        const apex = crown.vert([0, yt, 0], [0, 1, 0], 0, 0, light);
        const first = crown.count;
        const rot = r() * 6;
        for (let i = 0; i < ring; i++) {
            const a = rot + (i / ring) * Math.PI * 2, rr = R * (0.75 + r() * 0.4);
            const droop = -0.35 * rr * 0.4;
            const p: V3 = [Math.cos(a) * rr, yb + droop, Math.sin(a) * rr];
            const n: V3 = [Math.cos(a), 0.55, Math.sin(a)];
            crown.vert(p, n, 0, 0, dark.clone().lerp(light, 0.35 + r() * 0.3));
            // inner, slightly higher point between tips: gives a ragged, star-shaped tier
            const a2 = a + Math.PI / ring, ri = rr * 0.55;
            crown.vert([Math.cos(a2) * ri, yb + (yt - yb) * 0.12, Math.sin(a2) * ri], [Math.cos(a2), 0.3, Math.sin(a2)], 0, 0, dark);
        }
        const m = ring * 2;
        for (let i = 0; i < m; i++) crown.idx.push(apex, first + ((i + 1) % m), first + i);
        // underside so the tier does not look hollow from below
        const under = crown.vert([0, yb + (yt - yb) * 0.25, 0], [0, -1, 0], 0, 0, dark.clone().multiplyScalar(0.6));
        for (let i = 0; i < m; i++) crown.idx.push(under, first + i, first + ((i + 1) % m));
    }
    // coarse: every other tier, with fewer points, no underside
    const midR = rng(seed + 9);
    for (let t = 0; t < tiers; t += 2) {
        const f = t / tiers, yb = base + (H - base) * f, yt = Math.min(H, base + (H - base) * (t + 3.2) / tiers);
        const R = R0 * Math.pow(1 - f, 0.9) + 0.25, apex = midCrown.vert([0, yt, 0], [0, 1, 0], 0, 0, light), first = midCrown.count, n = 12, rot = midR() * 6;
        for (let i = 0; i < n; i++) {
            const tip = i % 2 === 0, a = rot + (i / n) * Math.PI * 2, rr = R * (tip ? 0.8 + midR() * 0.35 : 0.6);
            midCrown.vert([Math.cos(a) * rr, yb + (tip ? -0.14 * rr : (yt - yb) * 0.1), Math.sin(a) * rr], [Math.cos(a), tip ? 0.55 : 0.3, Math.sin(a)], 0, 0, tip ? dark.clone().lerp(light, 0.5) : dark);
        }
        for (let i = 0; i < n; i++) midCrown.idx.push(apex, first + ((i + 1) % n), first + i);
    }
    low.tube([0, -0.3, 0], [0, H * 0.15, 0], 0.32, 0.25, 5, new Color(0.1, 0.07, 0.05));
    const lowR = rng(seed + 5);
    const lowCone = (y0: number, y1: number, R: number) => {
        const ap = low.vert([0, y1, 0], [0, 1, 0], 0, 0, light);
        const f = low.count;
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2, rr = R * (0.85 + lowR() * 0.3);
            low.vert([Math.cos(a) * rr, y0, Math.sin(a) * rr], [Math.cos(a), 0.5, Math.sin(a)], 0, 0, dark.clone().lerp(light, 0.4));
        }
        for (let i = 0; i < 7; i++) low.idx.push(ap, f + ((i + 1) % 7), f + i);
    };
    lowCone(base, H * 0.62, R0 + 0.2);
    lowCone(H * 0.45, H, R0 * 0.6);
    return { trunk: trunk.geometry(), crown: crown.geometry(), crownKind: 'solid', midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: H };
}

function pine(seed: number): Model {
    const H = 17, r = rng(seed);
    const trunk = new Geo(), crown = new Geo(), low = new Geo(), midTrunk = new Geo(), midCrown = new Geo();
    const top: V3 = [(r() - 0.5) * 0.8, H * 0.82, (r() - 0.5) * 0.8];
    // grey bark low, orange-brown "fox" bark higher up
    trunk.tube([0, -0.3, 0], [top[0] * 0.4, H * 0.4, top[2] * 0.4], 0.3, 0.2, 6, new Color(0.75, 0.68, 0.62), 0, 0.5, 0, 0.5, new Color(1.5, 0.8, 0.45));
    trunk.tube([top[0] * 0.4, H * 0.4, top[2] * 0.4], top, 0.2, 0.09, 6, new Color(1.5, 0.8, 0.45), 0, 0.5, 0.5, 1, new Color(1.6, 0.85, 0.45));
    midTrunk.tube([0, -0.3, 0], top, 0.28, 0.09, 4, new Color(0.75, 0.68, 0.62), 0, 0.5, 0, 1, new Color(1.6, 0.85, 0.45));
    const dark = hsl(0.3, 0.38, 0.09), light = hsl(0.24, 0.32, 0.22);
    const clumps = 12;
    for (let i = 0; i < clumps; i++) {
        const f = i / (clumps - 1);                       // 0 = lowest clump, 1 = leader
        const a = r() * Math.PI * 2, d = (1 - f) * (1.4 + r() * 1.6) + 0.2;
        const y = H * (0.66 + f * 0.3) + (r() - 0.5) * 0.8;
        const c: V3 = [top[0] + Math.cos(a) * d, y, top[2] + Math.sin(a) * d];
        const rad = 0.8 + r() * 0.7 + (1 - f) * 0.4;
        if (d > 0.6) trunk.tube([top[0] * 0.9, y - 0.8, top[2] * 0.9], c, 0.08, 0.04, 4, new Color(1.4, 0.8, 0.5), 0, 0.5, 0.8, 1);
        // a needle-tuft clump: dark core + a few mostly flat cards
        const C = new Vector3(...c);
        crown.blob(c, [rad * 0.75, rad * 0.4, rad * 0.75], 0, 0.3, r, (ny) => { const k = 0.45 + 0.3 * Math.max(0, ny); return new Color(k, k, k); }, CORE_PINE);
        if (i % 2) midCrown.blob(c, [rad * 0.85, rad * 0.45, rad * 0.85], 0, 0.1, rng(seed + 20 + i), (ny) => { const k = 0.45 + 0.3 * Math.max(0, ny); return new Color(k, k, k); }, CORE_PINE);
        const nrm = (p: Vector3) => p.clone().sub(C).divideScalar(rad).add(new Vector3(0, 0.9, 0)).normalize();
        const shade = (p: Vector3) => { const k = 0.8 + 0.4 * Math.max(-0.5, Math.min(1, (p.y - C.y) / rad)); return new Color(k, k, k); };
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
    low.tube([0, -0.3, 0], top, 0.28, 0.1, 5, new Color(0.35, 0.18, 0.1));
    low.blob([top[0], H * 0.84, top[2]], [3.0, 1.6, 3.0], 1, 0.2, rng(seed + 3), (ny) => dark.clone().lerp(light, Math.max(0, ny) * 0.8 + 0.1));
    return { trunk: trunk.geometry(), crown: crown.geometry(), crownKind: 'cards', midTrunk: midTrunk.geometry(), midCrown: midCrown.geometry(), low: low.geometry(), height: H };
}

let models: Record<Species, Model> | undefined;
export function speciesModels(): Record<Species, Model> {
    return models ??= {
        // small-leaved linden: tall, dense, ovate crown (the classic Swedish street tree)
        linden: broadleaf({ H: 12, trunkTop: 3.6, trunkR: 0.26, centre: 7.4, rx: 3.9, ry: 4.4, clusters: 26, cardsPer: 3, cardSize: 3.0,
            coreScale: 0.62, uv: UV_BROAD, core: CORE_BROAD, branches: 5, seed: 101, lowCol: hsl(0.23, 0.4, 0.33) }),
        // maple / oak: broader, rounder crown
        maple: broadleaf({ H: 11, trunkTop: 3.0, trunkR: 0.28, centre: 6.6, rx: 4.6, ry: 3.8, clusters: 28, cardsPer: 3, cardSize: 3.1,
            coreScale: 0.62, uv: UV_BROAD, core: CORE_BROAD, branches: 6, seed: 202, lowCol: hsl(0.25, 0.4, 0.31) }),
        // birch: white trunk visible high up, narrow airy crown of hanging twigs
        birch: broadleaf({ H: 14, trunkTop: 7.5, trunkR: 0.17, centre: 9.2, rx: 2.6, ry: 4.2, clusters: 18, cardsPer: 2, cardSize: 2.5,
            coreScale: 0.42, uv: UV_BIRCH, core: CORE_BIRCH, branches: 4, birch: true, seed: 303, lowCol: hsl(0.21, 0.42, 0.4) }),
        spruce: spruce(404),
        pine: pine(505),
    };
}
