// A leafy tree without its leaves, near the camera: a leader and boughs that fork out to fine twigs, in its kind's own outline. The wood is of bark; a twig
// is one slender triangle (twigMaterial.ts turns it to the camera). It stands instead of the crown of leaf cards (trees.ts), which only has a burst
// of twigs on each card. Built once for each kind, at the size of its leafy model (species.ts).
import { Color, Vector3, type BufferGeometry } from 'three';
import { Geo, type V3 } from './geo.ts';
import { LITE } from '../../device.ts';
import { BARK_M, barkU, type Bark } from './placement.ts';
import { rng } from './rand.ts';
import { BASE, bends, roots } from './roots.ts';

export type Bare = { wood: BufferGeometry; twigs: BufferGeometry; /** the same two, coarse, for a little way off */ midWood: BufferGeometry; midTwigs: BufferGeometry };
/** How a kind grows without its leaves: within the same egg as its leafy crown (species.ts), so that a tree is as high and as wide the year round. */
type Grows = {
    seed: number; /** the trunk: where the lowest boughs leave it, and its radius (m) */ from: number; r: number; birch?: boolean; bark: Bark;
    /** the crown's middle over the ground and its half width and height (m), out to the tips of its twigs */ centre: number; rx: number; ry: number;
    boughs: number; /** how far out of the straight way a bough's knee lies, of its length */ crook?: number; /** how much of the way to its end a bough has risen where it leaves the trunk: near 1 it goes level, near 0 straight up along it */ level: number;
    /** branches on a bough, twigs on a branch, and how many of them fork */ branches: number; twigs: number; fork: number;
    /** how long a twig is (m), and how much it hangs (0: it bends up) */ long: number; hang: number; /** colour of the twigs, and of their tips */ twig: Color; tip: Color;
};
const WOOD = new Color(1, 1, 1);

/** A coarse tree's few twigs are so much wider: more than the least a twig is drawn as at 70 m (twigMaterial.ts), to cover what many fine ones do. */
const WIDER = LITE ? 4.5 : 7;

const across = (d: Vector3) => new Vector3().crossVectors(d, Math.abs(d.y) < 0.95 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
/** `d` leant `a` rad to a side, that side `turn` rad round it. */
function leant(d: Vector3, a: number, turn: number) {
    const u = across(d), v = new Vector3().crossVectors(d, u);
    return d.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a) * Math.cos(turn)).addScaledVector(v, Math.sin(a) * Math.sin(turn)).normalize();
}
const v3 = (p: Vector3): V3 => [p.x, p.y, p.z];

/** The wood and the twigs of a kind; `coarse`: a tenth of them, its boughs flat pieces too. */
function grow(k: Grows, coarse = false): [wood: BufferGeometry, twigs: BufferGeometry] {
    const wood = new Geo(), twigs = new Geo(), r = rng(k.seed), r2 = rng(k.seed + 1), [U, U1] = barkU(k.bark), high = k.centre + k.ry * 0.96;
    const limb = (a: Vector3, b: Vector3, ra: number, rb: number, seg: number, c = WOOD, top = WOOD, from = 0) => wood.tube(v3(a), v3(b), ra, rb, seg, c, U, U1, from / BARK_M, (from + a.distanceTo(b)) / BARK_M, top);
    /** A bough, three-sided with an edge up: snow lies along that, and its sides stay bark. */
    const bough = (a: Vector3, b: Vector3, ra: number, rb: number) => {
        const d = b.clone().sub(a).normalize(), side = across(d), top = new Vector3().crossVectors(side, d), n = wood.count, long = a.distanceTo(b) / BARK_M;
        if (top.y < 0) top.negate();
        for (let i = 0; i <= 3; i++) {
            const t = (i / 3) * 6.283, out = top.clone().multiplyScalar(Math.cos(t)).addScaledVector(side, Math.sin(t));
            wood.vert(v3(a.clone().addScaledVector(out, ra)), out, U + (U1 - U) * i / 3, 0, WOOD); wood.vert(v3(b.clone().addScaledVector(out, rb)), out, U + (U1 - U) * i / 3, long, WOOD);
        }
        const flip = new Vector3().crossVectors(top, side).dot(d) > 0;
        for (let i = 0; i < 3; i++) { const q = n + i * 2; if (flip) wood.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else wood.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    };
    /** A slender piece from a to b: its corners' normals are the way it goes, u how far out to a side (m), v how much of the sky it takes. */
    const slip = (a: Vector3, b: Vector3, wa: number, wb: number, c: Color, end: Color) => {
        const d = b.clone().sub(a).normalize(), n = twigs.count, lit = 0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - d.y * d.y));
        for (const s of [-1, 1]) twigs.vert(v3(a), d, s * wa, lit, c);
        if (wb) { for (const s of [-1, 1]) twigs.vert(v3(b), d, s * wb, lit, end); twigs.idx.push(n, n + 1, n + 3, n, n + 3, n + 2); }
        else { twigs.vert(v3(b), d, 0, lit, end); twigs.idx.push(n, n + 1, n + 2); }
    };
    /** How far it is from p along d to the edge of the crown. */
    const room = (p: Vector3, d: Vector3) => {
        const px = p.x / k.rx, py = (p.y - k.centre) / k.ry, pz = p.z / k.rx, dx = d.x / k.rx, dy = d.y / k.ry, dz = d.z / k.rx, A = dx * dx + dy * dy + dz * dz, B = px * dx + py * dy + pz * dz, D = B * B - A * (px * px + py * py + pz * pz - 1);
        return D > 0 ? Math.max(0, (-B + Math.sqrt(D)) / A) : 0;
    };
    // the trunk and its leader, swaying a little
    const line = [0, 0.1, 0.3, 0.6, 1].map((f, i) => new Vector3((i > 1 ? r() - 0.5 : 0) * 0.7 * f, i ? f * high : -0.3, (i > 1 ? r() - 0.5 : 0) * 0.7 * f)), at = (y: number) => {
        let i = 1;
        while (i < line.length - 1 && line[i]!.y < y) i++;
        const a = line[i - 1]!, b = line[i]!;
        return a.clone().lerp(b, (y - a.y) / (b.y - a.y));
    }, thick = (y: number) => k.r * (y < 0.5 ? 1.15 : 1) * Math.max(0.04, 1 - 0.98 * (y / high)) ** 0.8;
    if (coarse) limb(line[0]!, line[4]!, k.r, 0.03, 3, k.birch ? WOOD.clone().multiplyScalar(0.7) : WOOD);
    else {
        const [, foot, ...rest] = line.map((p, i) => ({ p: v3(p), r: thick(p.y), c: WOOD, seg: i < 2 ? 6 : 3 }));
        roots(wood, foot!.p, thick(0), foot!.r, 6, k.bark, k.birch ? FOOT : WOOD.clone().multiplyScalar(0.42), WOOD, k.seed, rest[0]!.p);
        bends(wood, BASE, [foot!, ...rest], k.bark, foot!.p[1] + 0.3);
    }
    /** Twigs along the way from a to b, off to all sides and forwards, and one on from its end; none goes far out of the crown. */
    const brush = (a: Vector3, b: Vector3, n: number, long: number, wide: number) => {
        const d = b.clone().sub(a).normalize(), turn = r2() * 6.28;
        for (let i = 0; i <= n; i++) {
            const last = i === n, p = a.clone().lerp(b, last ? 0.98 : 0.25 + 0.72 * (i + r2() * 0.6) / n), way = last ? leant(d, 0.2 * r2(), turn) : leant(d, 0.5 + r2() * 0.5, turn + i * 2.4);
            way.y += 0.14 - k.hang; way.normalize();
            const l = Math.max(long * 0.35, Math.min(long * (0.7 + r2() * 0.6), k.hang ? 9 : room(p, way) + 0.12)), knee = p.clone().addScaledVector(way, l * (0.35 + 0.3 * r2())), on = leant(way, 0.35 + r2() * 0.3, i * 1.7 + turn);
            on.y += 0.12 - k.hang * 0.8;
            slip(p, p.clone().addScaledVector(way, l), coarse ? wide * (k.hang ? 1 : 1.5) * WIDER : wide, 0, k.twig, k.tip);
            // a fork, off to the side
            if (r2() < k.fork) slip(knee, knee.clone().addScaledVector(on.normalize(), l * 0.6), wide * 0.7, 0, k.twig, k.tip);
        }
    };
    for (let i = 0; i < k.boughs; i++) {
        // its end lies on the crown's edge, the ends spread evenly over it, but for its underside
        const f = (i + 0.5) / k.boughs, y = -0.82 + 1.7 * f, a = i * 2.4 + r() * 0.4, wide = Math.sqrt(1 - y * y) * k.rx * 0.86, end = new Vector3(Math.cos(a) * wide, k.centre + y * k.ry * 0.9, Math.sin(a) * wide);
        const foot = at(Math.max(k.from + r() * 0.5, Math.min(high * 0.86, k.from + (end.y - k.from) * k.level + r() * 0.3))), rad = Math.max(0.02, thick(foot.y) * 0.5);
        // up and out, and over: the knee lies above the straight way there
        const knee = foot.clone().lerp(end, 0.5).add(new Vector3(0, 0.1 * foot.distanceTo(end) * (end.y > foot.y ? 0.5 : 1.6), 0));
        // (a crooked kind's goes off to a side first, and up or down)
        if (k.crook) { const off = k.crook * foot.distanceTo(end); knee.addScaledVector(across(end.clone().sub(foot).normalize()), (i % 2 ? 1 : -1) * off * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7)))).y += (i % 3 - 1) * 0.35 * off; }
        const way = knee.clone().sub(foot).normalize(), on = end.clone().sub(knee).normalize(), reach = foot.distanceTo(end);
        if (coarse) { slip(foot, knee, rad, rad * 0.6, k.birch ? PALE : BOUGH, BOUGH); slip(knee, end, rad * 0.6, 0.01, k.birch ? k.twig : BOUGH, k.twig); }
        else { bough(foot, knee, rad, rad * 0.6); bough(knee, end, rad * 0.6, 0.012); }
        // (a coarse one without branches has its twigs along all of the bough)
        brush(k.branches ? knee : foot.clone().lerp(end, 0.15), end, k.twigs, k.long, 0.008);
        for (let j = 0; j < k.branches; j++) {
            const g = 0.3 + 0.62 * (j + r() * 0.5) / k.branches, from = g < 0.5 ? foot.clone().lerp(knee, g * 2) : knee.clone().lerp(end, g * 2 - 1), dir = leant(g < 0.5 ? way : on, 0.8 + r() * 0.35, j * 2.6 + i + r());
            dir.y += k.birch ? 0.1 : 0.25; dir.normalize();
            const l = Math.min(reach * (0.7 - 0.3 * g) * (0.8 + r() * 0.4), room(from, dir) * 0.88);
            if (l < 0.3) continue;
            const to = from.clone().addScaledVector(dir, l);
            slip(from, to, rad * 0.34, 0.007, BOUGH, k.twig);
            brush(from, to, k.twigs, k.long, 0.007);
        }
    }
    brush(at(high * 0.8), at(high), 6, k.long, 0.009);
    return [wood.geometry(), twigs.geometry()];
}
/** What a bough drawn as a flat piece has of its bark's colour; a birch's foot (species.ts has the same). */
const BOUGH = new Color(0.16, 0.115, 0.085), PALE = new Color(0.5, 0.47, 0.43), FOOT = new Color(0.1, 0.09, 0.08);

const KINDS: Record<string, Grows> = {
    // broad and domed, dense with fine reddish twigs, its boughs up and out
    linden: { seed: 1101, bark: 'ridges', from: 2.9, r: 0.27, centre: 7.4, rx: 4.5, ry: 4.7, boughs: LITE ? 12 : 15, level: 0.42, branches: 5, twigs: LITE ? 4 : 6, fork: LITE ? 0.45 : 0.9, long: 0.95, hang: 0, twig: new Color(0.115, 0.075, 0.052), tip: new Color(0.17, 0.085, 0.055) },
    // low and round, its boughs wide apart and stout to their ends, its twigs few and thick
    maple: { seed: 1202, bark: 'ridges', from: 2.2, r: 0.29, centre: 6.6, rx: 5, ry: 4.1, boughs: LITE ? 12 : 14, level: 0.55, branches: 5, twigs: LITE ? 4 : 5, fork: LITE ? 0.45 : 0.85, long: 0.85, hang: 0, twig: new Color(0.13, 0.1, 0.075), tip: new Color(0.16, 0.1, 0.07) },
    // wide and low on a stout trunk, its boughs nearly level, its twigs short, thick and in bunches
    oak: { seed: 1606, bark: 'plates', from: 2, r: 0.43, centre: 6.5, rx: 6, ry: 4.2, boughs: LITE ? 12 : 14, level: 0.6, crook: 0.2, branches: 6, twigs: LITE ? 4 : 6, fork: LITE ? 0.5 : 1, long: 0.7, hang: 0, twig: new Color(0.12, 0.095, 0.075), tip: new Color(0.15, 0.105, 0.075) },
    // white and slender, its boughs steep, its long thin twigs hanging in veils
    birch: { seed: 1303, bark: 'birch', from: 4.6, r: 0.17, birch: true, centre: 9.2, rx: 2.3, ry: 4.6, boughs: LITE ? 11 : 13, level: 0.3, branches: 4, twigs: LITE ? 4 : 6, fork: LITE ? 0.4 : 0.8, long: 1.25, hang: 0.85, twig: new Color(0.085, 0.055, 0.05), tip: new Color(0.11, 0.06, 0.055) },
};
const made: Partial<Record<string, Bare>> = {};
/** A bare tree of a kind, or null where it has none of its own yet. */
export const bareModel = (sp: string): Bare | null => { const k = KINDS[sp]; if (!k) return null;
    if (!made[sp]) { const [wood, twigs] = grow(k), [midWood, midTwigs] = grow({ ...k, boughs: LITE ? (k.hang ? 8 : 10) : k.hang ? 11 : 14, branches: LITE ? 0 : 2, twigs: LITE ? 10 : 3, fork: 0, long: k.long * (LITE ? 1.35 : 1.15) }, true); made[sp] = { wood, twigs, midWood, midTwigs }; }
    return made[sp]!;
};
