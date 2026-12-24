// A mid block's meshes (format.ts) as plain arrays: the ground (textured by the block's picture) and
// the solids (forest canopy and buildings, vertex coloured). Everything in the block's own frame,
// from its north-west corner, so 20 km from the station nothing shakes. Each vertex knows its
// sub-tile (`cell`), so the shader can leave out what a full tile already draws. Pure: it runs in
// the mid worker.
import { sortInParts, type Parts } from '../../../../../packages/town-kit/src/in-parts.ts';
import { ROOF_TINTS, type MidBlock } from './format.ts';

export type MidMesh = {
    /** `cell`: the sub-cell, and in its fraction how much of what the vertex stands for sheds its leaves (`leafyCell`) */
    pos: Float32Array; cell: Float32Array; index: Uint32Array;
    /** smooth vertex normals (in the worker, not on the page) */
    normal: Float32Array;
    /** ground: uv; solids: colour */
    uv?: Float32Array; col?: Float32Array;
    /** its parts, its triangles in their order (../parts.ts) */
    parts: Parts;
};

/** `stride`: take every stride-th height (mid: 1 is 25 m, 2 is 50 m on phones). `sink`: how far the
 *  ground and canopy go under the true ground; `skirts`: walls down at each sub-cell's edges;
 *  `minArea`: buildings smaller than this (m²) are left out; `walls`: without skirts, the edges of each sub-cell that
 *  get one all the same (bits WALL), WALL_DOWN deep. */
export type MidOptions = { stride: number; sink?: number; skirts?: boolean; minArea?: number; walls?: Uint8Array | null };
/** A sub-cell's edges in `walls`, and how far a wall there hangs down (m). */
export const WALL = { n: 1, s: 2, w: 4, e: 8 }, WALL_DOWN = 15;

/** Whether the block has land in sub-cell `sub` (a block of more than 32 sub-cells has it in all). */
export const hasCell = (b: MidBlock, sub: number) => b.subs * b.subs > 32 || ((b.cells >>> sub) & 1) === 1;

/** How far the ground and canopy sink, so a full tile's ground always lies over them at the seams (m). */
export const SINK = 0.25;
/** How far skirts hang down at a sub-tile's edges (m): no cracks against the full tiles. */
export const SKIRT = 6;
/** A canopy's height over the ground (m), and how much of a cell must be forest to have one. */
export const CANOPY = 15, FORESTED = 110;
/** Tree tops over a wood's edge: about so far apart (m), and at most so many along a cell's side. */
const TOP_EVERY = 7, TOPS = 5;
/** A wood's colour from afar, linear: what its trees come to together where they take over from the block (measured from the water tower). */
const WOOD = [0.068, 0.105, 0.04] as const;
/** A wood's side is lighter than its top by so much: one sees its leaves there, from above the dark between the crowns too (measured from a field in front of it). */
const EDGE = 1.4;
/** Cells no wider than this (m) have crowns over their canopy; those farther off are too small to be seen. */
const CROWNED = 50;

/** The sub-cell a point in the block's frame lies in. */
const subAt = (b: MidBlock, x: number, z: number) => {
    const c = b.size / b.subs, k = b.subs - 1;
    return Math.min(k, Math.max(0, Math.floor(z / c))) * b.subs + Math.min(k, Math.max(0, Math.floor(x / c)));
};

/** Each vertex's normal: the sum of its triangles' (area-weighted), normalised. */
export function normalsOf(pos: Float32Array, index: Uint32Array): Float32Array {
    const n = new Float32Array(pos.length);
    for (let t = 0; t < index.length; t += 3) {
        const a = index[t]! * 3, b = index[t + 1]! * 3, c = index[t + 2]! * 3;
        const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
        const vx = pos[c]! - pos[a]!, vy = pos[c + 1]! - pos[a + 1]!, vz = pos[c + 2]! - pos[a + 2]!;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
    }
    for (let k = 0; k < n.length; k += 3) {
        const l = Math.hypot(n[k]!, n[k + 1]!, n[k + 2]!) || 1;
        n[k] /= l; n[k + 1] /= l; n[k + 2] /= l;
    }
    return n;
}

/** How many of a wood's trees shed their leaves: linden, oak, maple and birch in the forest's mix (nature/placement.ts). */
const LEAF_TREES = 0.3;
/** A vertex's `cell` that also says how much of it sheds its leaves, 0..1. Read by BlockLayer.tsx, which makes it a whole number again (so under a half). */
export const LEAF_ROOM = 0.4, leafyCell = (sub: number, share: number) => sub + LEAF_ROOM * share;

/** How much more a wood's sides and crowns are turned to the sky than their triangles. */
const LEAFY = 0.5;

class Out {
    pos: number[] = []; cell: number[] = []; index: number[] = []; uv: number[] = []; col: number[] = [];
    /** the vertices from .. to that are leaves: lit, and snowed on, as boughs that stand every way, not as walls */
    private readonly leaves: [number, number][] = [];
    leafy(from: number) { this.leaves.push([from, this.pos.length / 3]); }
    v(x: number, y: number, z: number, c: number) { this.pos.push(x, y, z); this.cell.push(c); return this.pos.length / 3 - 1; }
    tri(a: number, b: number, c: number) { this.index.push(a, b, c); }
    quad(a: number, b: number, c: number, d: number) { this.index.push(a, b, c, a, c, d); }
    rgb(r: number, g: number, b: number, k = 3) { for (let i = 0; i < k; i++) this.col.push(r, g, b); }
    done(uv: boolean): MidMesh {
        const pos = new Float32Array(this.pos), index = new Uint32Array(this.index), normal = normalsOf(pos, index);
        for (const [from, to] of this.leaves) for (let k = from * 3; k < to * 3; k += 3) {
            const y = normal[k + 1]! + LEAFY, l = Math.hypot(normal[k]!, y, normal[k + 2]!) || 1;
            normal[k] /= l; normal[k + 1] = y / l; normal[k + 2] /= l;
        }
        return {
            pos, cell: new Float32Array(this.cell), index, normal, parts: sortInParts(pos, index),
            ...(uv ? { uv: new Float32Array(this.uv) } : { col: new Float32Array(this.col) }),
        };
    }
}

/** The ground: per sub-tile its own grid (so a sub-tile can be left out whole) with skirts round it. */
export function midGround(b: MidBlock, o: MidOptions): MidMesh {
    const out = new Out(), n = b.n, step = b.size / (n - 1), per = Math.round((n - 1) / b.subs), s = o.stride;
    const sink = o.sink ?? SINK;
    const h = (i: number, j: number) => b.heights[j * n + i]! - sink;
    for (let sub = 0; sub < b.subs * b.subs; sub++) {
        if (!hasCell(b, sub)) continue;
        const i0 = (sub % b.subs) * per, j0 = Math.floor(sub / b.subs) * per, m = Math.ceil(per / s) + 1;
        const at = (k: number) => Math.min(k * s, per);
        const first = out.pos.length / 3;
        for (let b2 = 0; b2 < m; b2++) for (let a = 0; a < m; a++) {
            const i = i0 + at(a), j = j0 + at(b2);
            out.v(i * step, h(i, j), j * step, sub);
            out.uv.push(i / (n - 1), 1 - j / (n - 1));
        }
        for (let b2 = 0; b2 + 1 < m; b2++) for (let a = 0; a + 1 < m; a++) {
            const p = first + b2 * m + a;
            // the same diagonal as the terrain mesh: (i, j) to (i+1, j+1)
            out.quad(p, p + m, p + m + 1, p + 1);
        }
        const wall = o.skirts === false ? o.walls?.[sub] ?? 0 : 15, down = o.skirts === false ? WALL_DOWN : SKIRT;
        if (!wall) continue;
        // skirts: each edge's vertices again, lower, the wall facing out
        const edge = (ks: number[], flip: boolean) => {
            const top = ks.map((k) => first + k), low = top.map((t) => {
                const x = out.pos[t * 3]!, y = out.pos[t * 3 + 1]!, z = out.pos[t * 3 + 2]!;
                out.uv.push(out.uv[t * 2]!, out.uv[t * 2 + 1]!);
                return out.v(x, y - down, z, sub);
            });
            for (let k = 0; k + 1 < top.length; k++) if (flip) out.quad(top[k]!, top[k + 1]!, low[k + 1]!, low[k]!); else out.quad(top[k]!, low[k]!, low[k + 1]!, top[k + 1]!);
        };
        const row = (r: number) => Array.from({ length: m }, (_, a) => r * m + a), col = (c: number) => Array.from({ length: m }, (_, r) => r * m + c);
        if (wall & WALL.n) edge(row(0), true);
        if (wall & WALL.s) edge(row(m - 1), false);
        if (wall & WALL.w) edge(col(0), false);
        if (wall & WALL.e) edge(col(m - 1), true);
    }
    return out.done(true);
}

/** A steady 0..1 for a place. */
const noise = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** The tree tops that stand up over a wood's edge, from vertex t0 to t1, facing as its side does: against the sky a wood is no wall. */
function tops(out: Out, t0: number, t1: number, cell: number, g: readonly number[], seed: number) {
    const at = (t: number, k: number) => out.pos[t0 * 3 + k]! * (1 - t) + out.pos[t1 * 3 + k]! * t;
    const long = Math.hypot(at(1, 0) - at(0, 0), at(1, 2) - at(0, 2)), n = Math.min(TOPS, Math.round(long / TOP_EVERY));
    for (let i = 0; i < n; i++) {
        const r = noise(seed * 91 + i, 5), q = noise(seed * 57, i + 9), mid = (i + 0.3 + 0.4 * r) / n, half = (0.55 + 0.3 * q) / n, a = Math.max(0, mid - half), b = Math.min(1, mid + half), shade = EDGE * (0.7 + 0.4 * q);
        const sub = leafyCell(cell, noise(seed * 23, i + 3) < LEAF_TREES ? 1 : 0);
        const p = out.v(at(b, 0), at(b, 1), at(b, 2), sub), k = out.v(at(a, 0), at(a, 1), at(a, 2), sub), top = out.v(at(mid, 0), at(mid, 1) + 2 + 6 * r * q + 3 * r, at(mid, 2), sub);
        out.rgb(g[0]! * shade, g[1]! * shade, g[2]! * shade, 3);
        out.tri(p, k, top);
    }
}

/** Crowns that stand up out of a cell's canopy, `n` of them, each three triangles: from above a wood is no meadow. Its corners: north-west, north-east, south-east, south-west. */
function crowns(out: Out, nw: number, ne: number, se: number, sw: number, cell: number, g: readonly number[], seed: number, n: number) {
    const at = (u: number, v: number, k: number) => (out.pos[nw * 3 + k]! * (1 - u) + out.pos[ne * 3 + k]! * u) * (1 - v) + (out.pos[sw * 3 + k]! * (1 - u) + out.pos[se * 3 + k]! * u) * v;
    for (let i = 0; i < n; i++) {
        const r = noise(seed * 73 + i, 3), q = noise(seed * 41, i + 7), u = (i % 2 + 0.25 + 0.5 * r) / 2, v = (Math.floor(i / 2) + 0.25 + 0.5 * q) / Math.max(1, Math.ceil(n / 2)), turn = r * 6, wide = 3.5 + 3 * q, shade = 0.7 + 0.7 * r, sub = leafyCell(cell, noise(seed * 29, i + 5) < LEAF_TREES ? 1 : 0);
        const x = at(u, v, 0), y = at(u, v, 1), z = at(u, v, 2), top = out.v(x, y + 4 + 5 * q, z, sub);
        const foot = [0, 1, 2].map((k) => { const a = turn - k * 2.0944; return out.v(x + Math.cos(a) * wide, y - 1.5, z + Math.sin(a) * wide, sub); });
        out.rgb(g[0]! * shade * 1.2, g[1]! * shade * 1.2, g[2]! * shade * 1.2, 1);
        out.rgb(g[0]! * shade * 0.7, g[1]! * shade * 0.7, g[2]! * shade * 0.7, 3);
        for (let k = 0; k < 3; k++) out.tri(top, foot[k]!, foot[(k + 1) % 3]!);
    }
}

/** The forest's canopy and the buildings, in one vertex-coloured mesh. */
export function midSolids(b: MidBlock, o: MidOptions): MidMesh {
    const out = new Out(), n = b.n, step = b.size / (n - 1), s = o.stride, cn = n - 1;
    const has = (sub: number) => hasCell(b, sub), sink = o.sink ?? SINK;
    // canopy over cells (stride × stride grid cells) that are forest enough
    const fc = Math.floor(cn / s);
    const wood = (ci: number, cj: number) => {
        if (ci < 0 || cj < 0 || ci >= fc || cj >= fc) return false;
        let f = 0;
        for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) f += b.forest[(cj * s + y) * cn + ci * s + x]!;
        return f / (s * s) >= FORESTED;
    };
    const hAt = (i: number, j: number) => b.heights[Math.min(j, n - 1) * n + Math.min(i, n - 1)]! - sink;
    for (let cj = 0; cj < fc; cj++) for (let ci = 0; ci < fc; ci++) {
        if (!wood(ci, cj)) continue;
        const x0 = ci * s * step, z0 = cj * s * step, x1 = x0 + s * step, z1 = z0 + s * step, sub = subAt(b, x0 + 1, z0 + 1);
        if (!has(sub)) continue;
        const i0 = ci * s, j0 = cj * s, i1 = i0 + s, j1 = j0 + s;
        const k = 0.85 + 0.3 * noise(ci + b.bx * 97, cj + b.by * 89), g: [number, number, number] = [WOOD[0] * k, WOOD[1] * k, WOOD[2] * k];
        const up = (i: number, j: number) => hAt(i, j) + CANOPY * (0.9 + 0.2 * noise(i + b.bx * 40, j + b.by * 40));
        const mix = leafyCell(sub, LEAF_TREES);
        const first = out.pos.length / 3;
        const a = out.v(x0, up(i0, j0), z0, mix), bb = out.v(x1, up(i1, j0), z0, mix), c = out.v(x1, up(i1, j1), z1, mix), d = out.v(x0, up(i0, j1), z1, mix);
        // (its tone goes evenly from corner to corner: a tone a cell made squares of a wood, seen from the air)
        for (const [i, j] of [[i0, j0], [i1, j0], [i1, j1], [i0, j1]] as const) { const t = (0.85 + 0.3 * noise(i + b.bx * 97, j + b.by * 89)) / k; out.rgb(g[0] * t, g[1] * t, g[2] * t, 1); }
        out.quad(a, d, c, bb);
        if (s * step <= CROWNED) crowns(out, a, bb, c, d, sub, g, noise(ci + b.bx * 131, cj + b.by * 57), s * step > 30 ? 4 : 2);
        // sides where the forest ends: down to the ground, a little darker
        const side = (p: [number, number, number], q: [number, number, number], open: boolean) => {
            if (!open) return;
            const t0 = out.v(p[0], up(p[1] ? i1 : i0, p[2] ? j1 : j0), p[2] ? z1 : z0, mix);
            const t1 = out.v(q[0], up(q[1] ? i1 : i0, q[2] ? j1 : j0), q[2] ? z1 : z0, mix);
            const l1 = out.v(q[0], hAt(q[1] ? i1 : i0, q[2] ? j1 : j0), q[2] ? z1 : z0, mix);
            const l0 = out.v(p[0], hAt(p[1] ? i1 : i0, p[2] ? j1 : j0), p[2] ? z1 : z0, mix);
            out.rgb(g[0] * EDGE, g[1] * EDGE, g[2] * EDGE, 2);
            out.rgb(g[0] * EDGE * 0.6, g[1] * EDGE * 0.6, g[2] * EDGE * 0.6, 2);   // (it is darker in under the trees)
            out.quad(t0, t1, l1, l0);
            tops(out, t0, t1, sub, g, noise(x0 + p[1] * 3, z0 + p[2] * 7));
        };
        side([x0, 0, 0], [x1, 1, 0], !wood(ci, cj - 1));   // north
        side([x1, 1, 1], [x0, 0, 1], !wood(ci, cj + 1));   // south
        side([x0, 0, 1], [x0, 0, 0], !wood(ci - 1, cj));   // west
        side([x1, 1, 0], [x1, 1, 1], !wood(ci + 1, cj));   // east
        out.leafy(first);
    }
    // buildings: a box on the oriented rectangle, a flat, gabled or hipped roof
    const ox = b.bx * b.size, oz = -(b.by + 1) * b.size;
    let last = 0;
    for (const k of b.buildings) {
        if (!k.more) last = subAt(b, k.cx - ox, k.cz - oz);
        if (o.minArea && k.len * k.wid < o.minArea) continue;
        const cx = k.cx - ox, cz = k.cz - oz, sub = last;
        if (!has(sub)) continue;
        const ca = Math.cos(k.angle), sa = Math.sin(k.angle), hl = k.len / 2, hw = k.wid / 2;
        // corners round the rectangle: along the length (ca, sa), across (−sa, ca)
        const corner = (u: number, w: number): [number, number] => [cx + ca * u - sa * w, cz + sa * u + ca * w];
        const cs = [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)];
        const y0 = k.more ? k.base : k.base - 0.5, y1 = k.base + k.height, [r, g, bl] = k.rgb.map((c) => (c / 255) ** 2.2) as [number, number, number];
        const shade = [0.95, 0.8, 0.95, 0.8];
        for (let e = 0; e < 4; e++) {
            const p = cs[e]!, q = cs[(e + 1) % 4]!;
            const a = out.v(p[0], y0, p[1], sub), bb = out.v(q[0], y0, q[1], sub), c = out.v(q[0], y1, q[1], sub), d = out.v(p[0], y1, p[1], sub);
            out.rgb(r * shade[e]!, g * shade[e]!, bl * shade[e]!, 4);
            out.quad(a, d, c, bb);
        }
        const t = noise(k.cx, k.cz), roof: [number, number, number] = k.tint ? ROOF_TINTS[k.tint - 1]!.map((c) => (c / 255) ** 2.2) as [number, number, number] : t < 0.45 ? [0.04, 0.04, 0.045] : t < 0.8 ? [0.2, 0.05, 0.035] : [0.09, 0.1, 0.11];
        const top = cs.map(([x, z]) => out.v(x, y1, z, sub));
        if (k.roof === 0 || k.roofH <= 0) {
            out.rgb(...(k.roof === 0 && !k.tint ? [0.12, 0.12, 0.12] as [number, number, number] : roof), 4);
            out.quad(top[0]!, top[3]!, top[2]!, top[1]!);
            continue;
        }
        out.rgb(...roof, 4);
        const yr = y1 + k.roofH, inset = k.roof === 2 ? Math.min(hw, hl * 0.5) : 0;
        const [ra, rb] = [corner(-hl + inset, 0), corner(hl - inset, 0)];
        const ridgeA = out.v(ra[0], yr, ra[1], sub), ridgeB = out.v(rb[0], yr, rb[1], sub);
        out.rgb(...roof, 2);
        // the two long slopes
        out.quad(top[0]!, ridgeA, ridgeB, top[1]!);
        out.quad(top[2]!, ridgeB, ridgeA, top[3]!);
        // the ends: gables in the wall's colour, or hipped faces in the roof's
        if (k.roof === 2) { out.tri(top[1]!, ridgeB, top[2]!); out.tri(top[3]!, ridgeA, top[0]!); continue; }
        const g1 = [out.v(cs[1]![0], y1, cs[1]![1], sub), out.v(rb[0], yr, rb[1], sub), out.v(cs[2]![0], y1, cs[2]![1], sub)];
        const g2 = [out.v(cs[3]![0], y1, cs[3]![1], sub), out.v(ra[0], yr, ra[1], sub), out.v(cs[0]![0], y1, cs[0]![1], sub)];
        out.rgb(r * 0.8, g * 0.8, bl * 0.8, 6);
        out.tri(g1[0]!, g1[1]!, g1[2]!); out.tri(g2[0]!, g2[1]!, g2[2]!);
    }
    return out.done(false);
}
