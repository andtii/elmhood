// The grass on the open fields and along the roads between them, near the camera: blades that stand up out of the field in
// its own colour (town-kit's open-ground.ts), daisies, buttercups and lupins among them from June to August, pale and low
// in winter, none in snow. All of it is plain solid triangles, a blade each (grassMaterial.ts: next to nothing a pixel), and only those in view are drawn.
import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { openColour, tallAt, type GenTile } from '@elmhood/town-kit';
import { TOUCH } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { asSeen, inView, lastLook, mayBeInView } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { Geo } from './geo.ts';
import { grassMaterial } from './grassMaterial.ts';
import { MEADOW_CELL, MEADOW_N, kindOf, type MeadowMask } from './meadowPlan.ts';
import { hashXZ, rng } from './rand.ts';
import type { PutStand } from './undergrowth.ts';

/** How far (m) from the camera it stands; it grows up out of the ground over the last metres. */
const REACH = TOUCH ? 22 : 34, GROWS = 8;
/** Nearer than this (m) stands finer grass instead of the far one, and nearer than that more of it, where one looks down between the blades. */
const NEAR = TOUCH ? 8 : 11, FEET = TOUCH ? 4 : 5, SOFT = 2;
/** The camera may go so far (m) before what stands is gone through again; and a far patch reaches so far from its middle. The near ones are a quarter of
 *  a cell each, so that few of their blades are drawn out of the picture. */
const STEP = 1, HALF = 2, QUARTER = 1.1;
/** Grass lower than this (0..1, `tallAt`) isn't drawn: on a ley or a grazed pasture the ground's own colour will do, and thin grass over
 *  all of a field looks like something strewn on a lawn. */
const LOWEST = 0.45;
/** Snow lying this deep (0..1) hides it. */
const SNOWED = 0.25;

// Colours are laid on the field's own: about 1. A flower's is divided by a field's middle colour, so it comes out its own.
const own = (red: number, green: number, blue: number) => new Color(red / 0.21, green / 0.27, blue / 0.075);
const HALF_CELL = MEADOW_CELL * 0.56;

/** Blades and what stands on stems, in a patch as wide as a cell. A corner's uv is the way out to its blade's edge (grassMaterial.ts). */
class Blades {
    readonly g = new Geo();
    constructor(readonly r: () => number, /** half its width (m) */ readonly half: number) {}
    /** One blade: where, which way it leans, how high, how far out its tip hangs; `bent`: in two pieces, so that it hangs over. */
    blade(x: number, z: number, a: number, h: number, lean: number, wide: number, foot: Color, tip: Color, bent: boolean) {
        const { g } = this, cs = Math.cos(a), sn = Math.sin(a), turn = a + (this.r() - 0.5) * 2.2, sx = -Math.sin(turn) * wide, sz = Math.cos(turn) * wide, n: [number, number, number] = [cs * 0.35, 1, sn * 0.35], k = g.count;
        for (const s of [-1, 1]) g.vert([x, 0, z], n, sx * s, sz * s, foot);
        if (bent) { const c = foot.clone().lerp(tip, 0.55); for (const s of [-1, 1]) g.vert([x + cs * lean * 0.3, h * 0.62, z + sn * lean * 0.3], n, sx * s * 0.8, sz * s * 0.8, c); }
        g.vert([x + cs * lean, h, z + sn * lean], n, 0, 0, tip);
        if (bent) g.idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4); else g.idx.push(k, k + 1, k + 2);
    }
    /** Tussocks: high in the middle and leaning out all round, each of a tone of its own, a blade in seven gone to straw. They stand on a jittered lattice. */
    tussocks(n: number, blades: number, wide: number, /** one blade in so many is of two pieces (0: none) */ bent: number, ears: boolean) {
        const { r, half } = this, turned = r() * 6.28;
        for (let t = 0; t < n; t++) {
            const f = (t + 0.5) / n, ring = Math.sqrt(f) * half * 1.05, turn = turned + t * 2.4 + r() * 0.6, x = Math.cos(turn) * ring, z = Math.sin(turn) * ring, size = 0.65 + r() * 0.6, spin = r() * 6.28, tone = 0.85 + r() * 0.3;
            for (let i = 0; i < blades; i++) {
                const a = spin + i * 2.4 + r() * 0.5, far = Math.sqrt((i + 0.5) / blades), out = 0.27 * far * size, h = (0.7 - 0.3 * far) * (0.65 + 0.6 * r()) * size, k = tone * (0.85 + r() * 0.3), straw = r() < 0.14;
                this.blade(x + Math.cos(a) * out, z + Math.sin(a) * out, a, h, (0.06 + 0.34 * far * r()) * size, wide * (0.75 + r() * 0.5), grey(0.52 * k), (straw ? new Color(2.3, 1.75, 2) : new Color(1.45, 1.62, 1.25)).multiplyScalar(k), bent > 0 && i % bent === 0);
            }
            // an ear over it, on a stem of straw
            if (ears && t % 2) {
                const a = r() * 6.28, h = (0.72 + r() * 0.2) * size, lean = 0.1 + r() * 0.12, cs = Math.cos(a), sn = Math.sin(a), pale = new Color(2.1, 1.6, 1.7), k0 = this.g.count + 3;
                this.blade(x, z, a, h, lean, 0.5, grey(0.8), pale, false);
                for (const [dx, dy, u] of [[0, -0.02, 0], [0.01, 0.04, 0.8], [0.03, 0.12, 0], [0.01, 0.04, -0.8]] as const) this.g.vert([x + cs * (lean + dx), h + dy, z + sn * (lean + dx)], [cs * 0.3, 1, sn * 0.3], -sn * u, cs * u, pale);
                this.g.idx.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
            }
        }
    }
    /** Low short blades all over it, between the tussocks. */
    low(n: number) {
        const { r, half } = this;
        for (let i = 0; i < n; i++) {
            const k = 0.8 + r() * 0.35;
            this.blade((r() * 2 - 1) * half, (r() * 2 - 1) * half, r() * 6.28, 0.1 + 0.2 * r(), 0.05 + 0.14 * r(), TOUCH ? 1.8 : 1.4, grey(0.5 * k), new Color(1.5, 1.66, 1.3).multiplyScalar(k), false);
        }
    }
    /** Daisies and buttercups, two flocks of them. */
    daisies() {
        const { g, r } = this, at = [0, 1].map(() => [(r() - 0.5) * 2 * HALF_CELL, (r() - 0.5) * 2 * HALF_CELL] as const), sun = own(0.8, 0.5, 0.02), white = own(0.8, 0.8, 0.74), stem = new Color(0.8, 0.95, 0.7);
        for (let k = 0; k < 12; k++) {
            const m = at[k % 2]!, b = r() * 6.28, d = 0.75 * Math.sqrt(r()), x = m[0] + Math.cos(b) * d, z = m[1] + Math.sin(b) * d, h = 0.5 + r() * 0.3, yellow = k > 8, a = r() * 6.28, ox = x + Math.cos(a) * 0.04, oz = z + Math.sin(a) * 0.04;
            this.blade(x, z, a, h, 0.04, 0.6, stem, stem, false);
            // a head: six corners, tilted a little to one side, and a daisy's yellow eye over them; a little larger from farther off, to be seen at all
            const round = (n: number, size: number, more: number, over: number, c: Color) => {
                const first = g.count;
                for (let q = 0; q < n; q++) { const w = a + (q / n) * 6.283, cs = Math.cos(w), sn = Math.sin(w); g.vert([ox + cs * size, h + over - 0.45 * Math.cos(w - a) * size, oz + sn * size], [0, 1, 0], cs * more, sn * more, c); }
                for (let q = 1; q + 1 < n; q++) g.idx.push(first, first + q + 1, first + q);
            };
            round(yellow ? 5 : 6, yellow ? 0.014 : 0.022, 0.6, 0, yellow ? sun : white);
            if (!yellow) round(3, 0.011, 0.25, 0.006, sun);
        }
    }
    /** Lupins: whorls of flowers up a stem, smaller and paler to the top, and a leaf of fingers at the foot. */
    lupins() {
        const { g, r } = this;
        for (let k = 0; k < 5; k++) {
            const x = (r() - 0.5) * HALF_CELL * 1.4, z = (r() - 0.5) * HALF_CELL * 1.4, h = 0.7 + r() * 0.35, c = k % 3 ? own(0.17, 0.09, 0.42) : own(0.52, 0.15, 0.32), turn = r() * 6.28;
            this.blade(x, z, turn, h * 0.9, 0.01, 1, new Color(0.7, 0.85, 0.7), new Color(0.9, 1.1, 0.8), false);
            for (let i = 0; i < 6; i++) this.blade(x, z, turn + i * 1.047, 0.22 + r() * 0.08, 0.17, 2.6, new Color(0.6, 0.8, 0.7), new Color(0.95, 1.2, 1), false);
            const WHORLS = 6;
            for (let w = 0; w < WHORLS; w++) {
                const f = w / WHORLS, y = h * (0.42 + 0.58 * f), wide = 0.052 * (1 - 0.78 * f), high = h * 0.13, tone = c.clone().multiplyScalar(0.75 + 1.3 * f), dark = tone.clone().multiplyScalar(0.6), top = g.vert([x, y + high, z], [0, 1, 0], 0, 0, tone), first = g.count;
                for (let q = 0; q < 4; q++) { const a = turn + w * 0.8 + q * 1.571, cs = Math.cos(a), sn = Math.sin(a); g.vert([x + cs * wide, y, z + sn * wide], [cs * 0.8, 0.6, sn * 0.8], cs * 0.35 * (1 - f), sn * 0.35 * (1 - f), q % 2 ? dark : tone); }
                for (let q = 0; q < 4; q++) g.idx.push(top, first + ((q + 1) % 4), first + q);
            }
        }
    }
}
const grey = (k: number) => new Color(k, k, k);
const patch = (seed: number, fill: (b: Blades) => void, half = HALF_CELL): BufferGeometry => { const b = new Blades(rng(seed), half); fill(b); return b.g.geometry(); };

/** What stands near and far: a patch of each, and how far from the camera. */
const MODELS = {
    far: { build: () => patch(81, (b) => b.tussocks(7, TOUCH ? 5 : 7, 1.35, 0, false)), mat: grassMaterial(NEAR - SOFT, REACH, SOFT) },
    near: { build: () => patch(82, (b) => { b.tussocks(TOUCH ? 4 : 5, TOUCH ? 10 : 13, TOUCH ? 1.4 : 1.15, TOUCH ? 2 : 1, true); b.low(TOUCH ? 34 : 45); }, HALF_CELL / 2), mat: grassMaterial(0, NEAR, SOFT) },
    feet: { build: () => patch(83, (b) => { b.tussocks(TOUCH ? 3 : 5, TOUCH ? 10 : 13, 1.1, TOUCH ? 2 : 1, false); b.low(TOUCH ? 65 : 95); }, HALF_CELL / 2), mat: grassMaterial(0, FEET, SOFT) },
    daisies: { build: () => patch(84, (b) => b.daisies()), mat: grassMaterial(0, REACH, GROWS) },
    lupins: { build: () => patch(85, (b) => b.lupins()), mat: grassMaterial(0, REACH, GROWS) },
};
type Kind = keyof typeof MODELS;

let made: Record<Kind, BufferGeometry> | undefined;
/** All the patches there are, by what they are; made once. */
export const grassPatches = () => (made ??= Object.fromEntries((Object.keys(MODELS) as Kind[]).map((k) => [k, MODELS[k].build()])) as Record<Kind, BufferGeometry>);

/** A steady 0..1 for a place's stretch of flowers: they stand many together. */
const stretch = (x: number, z: number, wide: number, salt: number) => rng(hashXZ(Math.floor(x / wide), Math.floor(z / wide), salt))();

const linear = new Color();
/** What the blades at (x, z) are coloured with: the field's colour there, gone to straw in winter, paler than the ground under it (ground/materials.ts TERRAIN_FRAG). */
function fieldColour(kind: 'base' | 'grass' | 'farmland', x: number, z: number, out: Float32Array, at: number) {
    const [r, g, b] = openColour(kind, x, z, true), dull = seasonLook.value.w;
    linear.setRGB(r / 255, g / 255, b / 255, 'srgb');
    const l = linear.r * 0.3 + linear.g * 0.59 + linear.b * 0.11;
    out[at] = linear.r + (l * 2.2 - linear.r) * dull;
    out[at + 1] = linear.g + (l * 1.6 - linear.g) * dull;
    out[at + 2] = linear.b + (l * 0.95 - linear.b) * dull;
}

/** Puts the grass of a tile's fields in place by `stand` (trees.ts); what it gives takes it away. */
export function buildMeadow(t: GenTile, mask: MeadowMask, stand: PutStand): () => void {
    const names = Object.keys(MODELS) as Kind[], models = grassPatches();
    const most = Math.ceil((2 * (REACH + HALF) / MEADOW_CELL + 1) ** 2), { minX, minZ } = t.bounds;
    const kinds = Object.fromEntries(names.map((name) => [name, { n: 0, m: new Float32Array(most * 16), c: new Float32Array(most * 3), order: new Uint16Array(most), stand: stand(most, models[name], true, MODELS[name].mat) }])) as Record<Kind, { n: number; m: Float32Array; c: Float32Array; order: Uint16Array; stand: ReturnType<PutStand> }>;
    // how high it stands in each cell (below 0: not asked yet), 0 where none does
    const highs = new Float32Array(MEADOW_N * MEADOW_N).fill(-1);
    const highAt = (i: number, j: number): number => {
        if (i < 0 || j < 0 || i >= MEADOW_N || j >= MEADOW_N) return 1;   // (the next tile's: as if it went on)
        const at = j * MEADOW_N + i, kind = kindOf(mask, at);
        if (highs[at]! < 0) { const h = kind && kind !== 'forest' ? tallAt(kind, minX + (i + 0.5) * MEADOW_CELL, minZ + (j + 0.5) * MEADOW_CELL) : 0; highs[at] = h < LOWEST ? 0 : h; }
        return highs[at]!;
    };
    const up = new Vector3(0, 1, 0), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3();
    /** What stands in a cell, worked out the first time the camera comes near (and again when the season has moved): where, its colour, its flowers. */
    type Cell = { m: Float32Array; /** its four quarters, for what stands near */ q: Float32Array; c: Float32Array; flowers: 'daisies' | 'lupins' | null };
    let cells: (Cell | null | undefined)[] = [], season = '';
    const cellAt = (i: number, j: number): Cell | null => {
        const at = j * MEADOW_N + i, was = cells[at];
        if (was !== undefined) return was;
        const tall = highAt(i, j), kind = kindOf(mask, at);
        if (!tall || !kind || kind === 'forest') return (cells[at] = null);
        const { y: autumn, w: dull } = seasonLook.value, gx = minX + (i + 0.5) * MEADOW_CELL, gz = minZ + (j + 0.5) * MEADOW_CELL;
        // a stretch ends in lower and thinner grass: `inner` is how many of the four beside it have any
        const inner = [highAt(i - 1, j), highAt(i + 1, j), highAt(i, j - 1), highAt(i, j + 1)].reduce((n, h) => n + (h ? 0.25 : 0), 0);
        const seed = rng(hashXZ(gx, gz, 91)), f = seed(), rim = 0.45 + 0.55 * inner;
        // (and not in a row: its outermost patches stand a little here and there)
        const px = gx + (seed() - 0.5) * 2 * (1 - inner), pz = gz + (seed() - 0.5) * 2 * (1 - inner);
        const cell: Cell = { m: new Float32Array(16), q: new Float32Array(64), c: new Float32Array(3), flowers: dull >= 0.05 || autumn !== 0 ? null : tall > 0.7 && stretch(gx, gz, 31, 93) < 0.3 && f < 0.75 ? 'lupins' : stretch(gx, gz, 23, 92) < 0.55 && f < 0.7 ? 'daisies' : null };
        m.compose(p.set(px, sampleGrid(t.terrain[0], px, pz) - 0.02, pz), q.setFromAxisAngle(up, Math.floor(seed() * 4) * 1.5708), sv.set(rim, (0.45 + 0.75 * tall) * (1 - 0.45 * dull) * rim, rim)).toArray(cell.m);
        for (let k = 0; k < 4; k++) {
            const x = px + (k & 1 ? 0.25 : -0.25) * MEADOW_CELL * rim, z = pz + (k & 2 ? 0.25 : -0.25) * MEADOW_CELL * rim;
            m.compose(p.set(x, sampleGrid(t.terrain[0], x, z) - 0.02, z), q.setFromAxisAngle(up, seed() * 6.28), sv).toArray(cell.q, k * 16);
        }
        fieldColour(kind, gx, gz, cell.c, 0);
        return (cells[at] = cell);
    };
    /** Has those in view drawn. */
    const fill = (eye = lastLook()) => {
        for (const k of Object.values(kinds)) {
            const round = k === kinds.near || k === kinds.feet ? QUARTER + 0.5 : HALF + 0.7;
            let seen = 0;
            for (let i = 0; i < k.n; i++) if (mayBeInView(k.m[i * 16 + 12]!, k.m[i * 16 + 13]!, k.m[i * 16 + 14]!, round, eye, 1.5 * STEP)) k.order[seen++] = i;
            k.stand.set(k.m, k.c, k.order, 0, seen, 0);
        }
    };
    const put = (k: Kind, cell: Cell, at = cell.m) => { const to = kinds[k]; to.m.set(at, to.n * 16); to.c.set(cell.c, to.n++ * 3); };
    const far = asSeen(t.bounds, REACH + HALF, (x, z) => {
        for (const k of Object.values(kinds)) k.n = 0;
        const { y: autumn, w: dull } = seasonLook.value, now = `${dull.toFixed(2)} ${autumn > 0}`, all = REACH + HALF;
        if (now !== season) { season = now; cells = []; }
        const cell = (v: number, o: number) => Math.floor((v - o) / MEADOW_CELL), clamp = (v: number) => Math.max(0, Math.min(MEADOW_N - 1, v));
        if (environment.snowCover < SNOWED && x > minX - all && x < minX + 250 + all && z > minZ - all && z < minZ + 250 + all) {
            for (let j = clamp(cell(z - all, minZ)); j <= clamp(cell(z + all, minZ)); j++) for (let i = clamp(cell(x - all, minX)); i <= clamp(cell(x + all, minX)); i++) {
                const d = Math.hypot(minX + (i + 0.5) * MEADOW_CELL - x, minZ + (j + 0.5) * MEADOW_CELL - z), c = d < all ? cellAt(i, j) : null;
                if (!c) continue;
                // (the shader makes each stand just as far as it should: here only what can be seen of it)
                if (d > NEAR - SOFT - HALF - STEP) put('far', c);
                if (d < NEAR + 2 * HALF) for (let k = 0; k < 4; k++) {
                    const one = c.q.subarray(k * 16, k * 16 + 16), off = Math.hypot(one[12]! - x, one[14]! - z) - QUARTER - STEP / 2;
                    if (off < NEAR) put('near', c, one);
                    if (off < FEET) put('feet', c, one);
                }
                if (c.flowers) put(c.flowers, c);
            }
        }
        fill({ x, z });
    }, STEP);
    const turned = inView(() => fill());
    return () => { far(); turned(); };
}
