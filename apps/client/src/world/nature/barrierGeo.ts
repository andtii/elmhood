// The geometry of hedges, fences, walls and guard rails along polylines (pure, numbers only: it
// runs in the tile worker too, for the gardens: ../gardens/gardenGeo.ts). barriers.ts draws them.
import { hashString } from '@elmhood/protocol';
import { Color, Vector3 } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { Geo, hex, hsl, picked } from './geo.ts';
import { rng } from './rand.ts';

type XZ = [number, number];
/** A colour as it is on a house, for this material: made for leaves, it gives a wall less light
 *  than a house's gets, and none of the sky's shine on it. */
export const paint = (c: Color) => c.setRGB(c.r * 1.35 + 0.022, c.g * 1.35 + 0.022, c.b * 1.35 + 0.022);
/** What the leaves of a hedge or a bush are coloured with (hedgeMat's picture of leaves times this). */
export const leafColour = (r: () => number) => hsl(0.22 + r() * 0.05, 0.3, 0.7 + r() * 0.12);
/** How many metres of leaves hedgeMat's picture shows, before it comes again. */
export const LEAVES = 1.5;
const NO_UV: [number, number, number, number] = [0, 0, 0, 0];

/** What a piece of timber says in its uvs, for the material that draws its grain (materials.ts `WOOD`): u from here on, in metres across it; v in metres
 *  along it, from a number of its own on (`TIMBERS` of them, so far apart), so that no two next to each other are the same. */
export const WOOD_U = 1, TIMBERS = 64, TIMBER = 8;

/** What a wall says it is laid of: u from here on plus the metres along it, v its height over the ground (materials.ts `MASONRY`). */
export const STONE_U = 1000, BRICK_U = 2000, BLOCK_U = 3000, RENDER_U = 4000, COPING_U = 5000;
/** What a wall is laid of, by what the map says, else its colour: red is brick, grey is blocks, anything else has a coat on. A guess, but for the map's. */
export function laidOf(material: string | undefined, c: Color): number {
    if (material === 'stone' || material === 'brick') return material === 'stone' ? STONE_U : BRICK_U;
    const most = Math.max(c.r, c.g, c.b), grey = most - Math.min(c.r, c.g, c.b) < 0.16 * most;
    return c.r > 1.6 * c.g ? BRICK_U : grey && most < 0.55 ? BLOCK_U : RENDER_U;
}

/**
 * Oriented box along a -> b with half width hw; bottom at ya0/yb0, top at ya1/yb1 (so it
 * follows the slope). Appends render faces to `g` (if given) and collision triangles to `col`.
 */
export function obox(g: Geo | null, col: { v: number[]; i: number[] } | null, a: XZ, b: XZ, ya0: number, yb0: number, ya1: number, yb1: number, hw: number, c: Color = new Color(), uv: typeof NO_UV | 'world' | { /** timber: which piece it is, and whether it stands (a post) or lies along a -> b */ wood: number; up?: boolean } | { /** masonry: what it is laid of, how far along the wall this piece begins and how high over the ground its foot is */ laid: number; along: number; foot: number } = NO_UV, cTop?: Color, /** of the faces below, those drawn (all) */ shown?: readonly number[]) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * hw, nz = (dx / L) * hw;
    // corners: 0..3 bottom (a-, a+, b+, b-), 4..7 top
    const P: [number, number, number][] = [
        [a[0] - nx, ya0, a[1] - nz], [a[0] + nx, ya0, a[1] + nz], [b[0] + nx, yb0, b[1] + nz], [b[0] - nx, yb0, b[1] - nz],
        [a[0] - nx, ya1, a[1] - nz], [a[0] + nx, ya1, a[1] + nz], [b[0] + nx, yb1, b[1] + nz], [b[0] - nx, yb1, b[1] - nz],
    ];
    // faces as corner quads, wound counter-clockwise from outside: top, bottom, the two sides, the ends at a and at b
    const F: [number, number, number, number][] = [[4, 5, 6, 7], [0, 3, 2, 1], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]];
    if (g) {
        const [u0, v0, u1, v1] = Array.isArray(uv) ? uv : NO_UV, wood = typeof uv === 'object' && 'wood' in uv ? uv : null, wall = typeof uv === 'object' && 'laid' in uv ? uv : null;
        const uvs: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        const e1 = new Vector3(), e2 = new Vector3(), n = new Vector3();
        for (const f of shown ? shown.map((i) => F[i]) : F) {
            const A = P[f[0]], B = P[f[1]], C = P[f[2]];
            e1.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
            e2.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]);
            n.crossVectors(e1, e2).normalize();
            const k = g.count;
            f.forEach((ci, j) => {
                const q = P[ci];
                let u = uvs[j][0], v = uvs[j][1];
                if (uv === 'world') { // world-scaled, so the repeat-wrapped texture runs on across pieces
                    if (Math.abs(n.y) > 0.5) { u = q[0] / LEAVES; v = q[2] / LEAVES; }
                    else { u = (q[0] * -n.z + q[2] * n.x) / LEAVES; v = q[1] / LEAVES; }
                }
                if (wall) {
                    // an end goes on round the corner, a top lies flat at its height
                    const far = ci % 4 > 1 ? L : 0, side = ci % 4 === 1 || ci % 4 === 2 ? hw * 2 : 0, end = Math.abs(n.x * dx + n.z * dz) > 0.5 * L;
                    u = wall.laid + wall.along + far + (end ? side : 0); v = wall.foot + (ci > 3 ? ya1 - ya0 : 0);
                }
                if (wood) {
                    // across it: over its width on what lies flat, else over its height, or a post's side; along it: its length
                    const far = ci % 4 > 1 ? L : 0, side = ci % 4 === 1 || ci % 4 === 2 ? hw * 2 : 0, up = ci > 3 ? ya1 - ya0 : 0, flat = Math.abs(n.y) > 0.5;
                    const across = wood.up ? (Math.abs(n.x * dx + n.z * dz) > 0.5 * L ? side : far) : flat ? side : up;
                    u = WOOD_U + across; v = (wood.wood % TIMBERS) * TIMBER + (wood.up ? (flat ? side : up) : far);
                }
                g.vert(q, n, u, v, cTop && ci >= 4 ? cTop : c);
            });
            g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
    }
    if (col) {
        const k = col.v.length / 3;
        for (const p of P) col.v.push(...p);
        for (const f of F) col.i.push(k + f[0], k + f[1], k + f[2], k + f[0], k + f[2], k + f[3]);
    }
}

/** Points every <= step metres along a polyline (keeps the original vertices); and whether a piece begins or ends a stretch of it. */
function* pieces(pts: XZ[], step: number): Generator<[XZ, XZ, boolean, boolean]> {
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.05) continue;
        const n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) {
            const t0 = k / n, t1 = (k + 1) / n;
            yield [[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], k === 0, k === n - 1];
        }
    }
}

/** Posts evenly along a polyline, about `spacing` apart, including both ends. */
function posts(pts: XZ[], spacing: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(L / spacing));
        for (let k = i === 0 ? 0 : 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    return out;
}

export type Barrier = NonNullable<GenTile['barriers']>[0] & { /** what its colours come from (default: its id and place) */ seed?: string; /** a fence's wall under it, and the pillars it stands between */ on?: { wall: number; colour?: string }; pillars?: string; /** how high above sea level it stands, on a deck (else on the ground) */ y?: number; /** a gate's leaf, from its hinge to its free end: with a stouter post at the hinge, and not solid */ gate?: boolean };

/** What a pane of bars says in its uvs, for the material that cuts the space between them away (materials.ts `BARS`): u from here on, in metres. */
export const BARS_U = 10;
/** How far apart the bars stand, middle to middle (m). */
export const BARS_GAP = 0.12;
/** And a pane of wire netting: u from minus this on, v its height in metres; the mesh is this wide. */
export const NET_U = -BARS_U, NET_GAP = 0.075;

/** And one of wooden pickets: u from here on; so far from one to the next (m), and this share of it the picket. */
export const PICKETS_U = 20, PICKETS_GAP = 0.13, PICKET = 0.62;
/** And one of boards edge to edge: u from here on; each so wide (m). */
export const BOARDS_U = 200, BOARD = 0.14;
/** Which picket or board a piece of fence begins with (they differ in tone by their number), from where it is. */
const firstOf = (a: XZ, n: number) => Math.abs(Math.round(a[0] * 7.3 + a[1] * 11.9)) % n;
/** A wooden fence higher than this (m) keeps people from looking in: of boards edge to edge, as one that is said to be. */
const CLOSED = 1.4;

/** Wooden pickets from a to b, `lo` to `hi` over the ground, or boards edge to edge: a pane on either side of the rails, each seen from its own side only. */
function woodPanes(boards: boolean, g: Geo, a: XZ, b: XZ, ya: number, yb: number, lo: number, hi: number, c: Color) {
    const gap = boards ? BOARD : PICKETS_GAP, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, from = (boards ? BOARDS_U : PICKETS_U) + firstOf(a, 1000) * gap, end = Math.max(1, Math.round(L / gap)) * gap, out = boards ? 0.012 : 0.03;
    for (const s of [1, -1]) {
        const k = g.count, n = new Vector3((-dz / L) * s, 0, (dx / L) * s), ox = n.x * out, oz = n.z * out;
        for (const [p, y, u, v] of [[a, ya, 0, lo], [b, yb, end, lo], [b, yb, end, hi], [a, ya, 0, hi]] as const) g.vert([p[0] + ox, y + v, p[1] + oz], n, from + u, v, c);
        g.idx.push(...(s > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
    }
}

/** Upright iron bars, or wire netting, from a to b between the heights `lo` and `hi` over the ground: a pane seen from both sides, with a rail along its top and
 *  one near its foot, or a wire along its top. */
function pane(net: boolean, g: Geo, a: XZ, b: XZ, ya: number, yb: number, lo: number, hi: number, c: Color) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, gap = net ? NET_GAP : BARS_GAP, end = Math.max(1, Math.round(L / gap)) * gap; // (whole ones from piece to piece)
    for (const s of [1, -1]) {
        const k = g.count, n = new Vector3((-dz / L) * s, 0, (dx / L) * s);
        for (const [p, y, u, v] of [[a, ya, 0, lo], [b, yb, end, lo], [b, yb, end, hi], [a, ya, 0, hi]] as const) g.vert([p[0], y + v, p[1]], n, net ? NET_U - u : BARS_U + u, v, c);
        g.idx.push(...(s > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
    }
    for (const y of net ? [hi - 0.015] : [lo + 0.1, hi - 0.06]) obox(g, null, a, b, ya + y - 0.015, yb + y - 0.015, ya + y + 0.015, yb + y + 0.015, 0.015, c, NO_UV, undefined, [0, 1, 2, 3]);
}

/** A piece of hedge from a to c, `ta` and `tc` high: narrower at its top, its sides in and out a little along it, and lit as if its edges were
 *  round (a clipped hedge is no box, its leaves stand out all ways). Its ends only where the hedge ends; its underside nobody sees. */
function hedgePiece(g: Geo, a: XZ, c: XZ, ya: number, yc: number, ta: number, tc: number, hw: number, base: Color, wob: (p: XZ) => number, first: boolean, last: boolean) {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / L, tz = (c[1] - a[1]) / L, nx = -tz, nz = tx, low = base.clone().multiplyScalar(0.55);
    /** the corner on side `s` (-1, 1) at the piece's end `e`, at its foot or its top; `out`, `up`: how far the normal points along the hedge, and up (snow lies
     *  where it does: on the top, not down the sides) */
    const corner = (e: 0 | 1, s: number, top: boolean, out: number, u: number, v: number, up = top ? 0.22 : 0.1) => {
        const p = e ? c : a, w = hw * (top ? 0.86 : 1) * (1 + 0.09 * s * wob([p[1] + s * 3, p[0]])), y = top ? (e ? yc + tc : ya + ta) : (e ? yc : ya) - 0.2;
        const n: [number, number, number] = [nx * s + tx * out, up, nz * s + tz * out];
        return g.vert([p[0] + nx * s * w, y, p[1] + nz * s * w], n, u, v, top ? base : low);
    };
    const along = (e: 0 | 1) => { const p = e ? c : a; return (p[0] * tx + p[1] * tz) / LEAVES; };
    const quad = (k: number[]) => g.idx.push(k[0]!, k[1]!, k[2]!, k[0]!, k[2]!, k[3]!);
    for (const s of [1, -1]) {
        const k = ([[0, false], [1, false], [1, true], [0, true]] as const).map(([e, top]) => corner(e, s, top, 0, along(e), (top ? (e ? yc + tc : ya + ta) : (e ? yc : ya) - 0.2) / LEAVES));
        quad(s > 0 ? k : [k[1]!, k[0]!, k[3]!, k[2]!]);
    }
    const t = ([[0, 1], [1, 1], [1, -1], [0, -1]] as const).map(([e, s]) => corner(e, s, true, 0, along(e), (s * hw) / LEAVES, 1.6));
    quad(t);
    for (const e of [0, 1] as const) {
        if (!(e ? last : first)) continue;
        const o = e ? 1.4 : -1.4, k = ([[1, false], [-1, false], [-1, true], [1, true]] as const).map(([s, top]) => corner(e, s, top, o, (s * hw) / LEAVES, (top ? (e ? yc + tc : ya + ta) : (e ? yc : ya) - 0.2) / LEAVES));
        quad(e ? k : [k[1]!, k[0]!, k[3]!, k[2]!]);
    }
}

/** How high the point is that a wooden post is cut to, so that the rain runs off it (m). */
const TIP = 0.035;
/** A wooden post at `p`, its four sides `hw` out, from `y0` to `y1` and up to a point. */
function woodPost(g: Geo, p: XZ, y0: number, y1: number, hw: number, c: Color) {
    const piece = firstOf(p, TIMBERS);
    obox(g, null, [p[0] - hw, p[1]], [p[0] + hw, p[1]], y0, y0, y1, y1, hw, c, { wood: piece, up: true }, undefined, [2, 3, 4, 5]);
    const top: [number, number, number] = [p[0], y1 + TIP, p[1]], from = piece * TIMBER, tone = c.clone().multiplyScalar(1.06);
    for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) {
        const k = g.count, n = new Vector3((ax + bx) * TIP, 2 * hw, (az + bz) * TIP);
        g.vert([p[0] + ax * hw, y1, p[1] + az * hw], n, WOOD_U, from, tone); g.vert([p[0] + bx * hw, y1, p[1] + bz * hw], n, WOOD_U + 2 * hw, from, tone); g.vert(top, n, WOOD_U + hw, from + hw, tone);
        g.idx.push(k, k + 1, k + 2);
    }
}

/** Adds hedges to `hedge` (hedgeMat), the rest to `rest` (plain colours), and their boxes to `col`. `step`: the hedges' pieces, metres. */
export function addBarriers(g: GenTile['terrain'][0], list: readonly Barrier[], hedge: Geo, rest: Geo, col: { v: number[]; i: number[] }, step = 0.8) {
    let level: number | undefined;
    const H = (p: XZ) => level ?? sampleGrid(g, p[0], p[1]);
    /** A wall `h` high, with its coping: of one colour all along (pieces lighter and darker than each other looked like boxes in a row). */
    const wall = (pts: XZ[], h: number, hw: number, base: Color, coping: boolean, laid: number) => {
        let along = 0;
        for (const [a, c, first, last] of pieces(pts, 1.6)) {
            const ya = H(a), yc = H(c);
            const ends = [...(first ? [4] : []), ...(last ? [5] : [])]; // (between its pieces, under the coping and in the ground nobody sees it)
            obox(rest, null, a, c, ya - 0.3, yc - 0.3, ya + h, yc + h, hw, base, laid ? { laid, along, foot: -0.3 } : NO_UV, base.clone().multiplyScalar(1.08), [...(coping ? [] : [0]), 2, 3, ...ends]);
            if (coping) obox(rest, null, a, c, ya + h, yc + h, ya + h + 0.06, yc + h + 0.06, hw + 0.03, base.clone().multiplyScalar(1.12), laid ? { laid: COPING_U, along, foot: h } : NO_UV, undefined, [0, 1, 2, 3, ...ends]);
            along += Math.hypot(c[0] - a[0], c[1] - a[1]);
        }
    };
    for (const b of list) {
        level = b.y;
        const r = rng(hashString(b.seed ?? b.id + b.pts[0].join()));
        const h = b.h;
        if (b.kind === 'hedge') {
            const hw = Math.min(0.6, 0.3 + h * 0.15);
            const base = leafColour(r);
            // smooth, position-based wobble so neighbouring pieces meet without steps
            const wob = (p: XZ) => 0.5 * Math.sin(p[0] * 1.7 + p[1] * 0.9) + 0.5 * Math.sin(p[0] * 0.63 - p[1] * 2.1);
            for (const [a, c, first, last] of pieces(b.pts, step)) {
                const ya = H(a), yc = H(c);
                const ta = h * (1 + 0.05 * wob(a)), tc = h * (1 + 0.05 * wob(c));
                hedgePiece(hedge, a, c, ya, yc, ta, tc, hw, base, wob, first, last);
            }
            for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, hw);
        } else if (b.kind === 'fence') {
            const metal = b.material === 'metal' || /chain|metal|mesh|railing|bars/.test(b.type ?? '');
            // painted white, falu red, or bare wood gone grey-brown
            const wood = b.colour ? paint(hex(b.colour)) : metal ? hsl(0.55, 0.05, 0.42) : r() < 0.35 ? hsl(0.1, 0.08, 0.86) : paint(r() < 0.5 ? picked(0.02, 0.5, 0.31) : picked(0.08, 0.16, 0.45));
            if (b.gate) { const p = b.pts[0], y = H(p); if (metal) obox(rest, null, [p[0] - 0.045, p[1]], [p[0] + 0.045, p[1]], y - 0.2, y - 0.2, y + h + 0.1, y + h + 0.1, 0.045, wood, NO_UV, undefined, [0, 2, 3, 4, 5]); else woodPost(rest, p, y - 0.2, y + h + 0.1, 0.045, wood); }
            // (what it stands on: its own height is what is left over it)
            const foot = b.on ? b.on.wall + 0.03 : 0, net = b.type === 'net', iron = net || b.type === 'iron', stone = b.pillars && hex(b.pillars);
            if (b.on) { const c = hex(b.on.colour ?? '#a3a19a'); wall(b.pts, b.on.wall, 0.11, c, false, laidOf(undefined, c)); }
            if (stone) for (const p of posts(b.pts, 3)) {
                const y = H(p);
                obox(rest, null, [p[0] - 0.15, p[1]], [p[0] + 0.15, p[1]], y - 0.3, y - 0.3, y + h + 0.03, y + h + 0.03, 0.15, stone, NO_UV, undefined, [2, 3, 4, 5]);
                // (its lid, 2 cm out all round)
                obox(rest, null, [p[0] - 0.17, p[1]], [p[0] + 0.17, p[1]], y + h + 0.03, y + h + 0.03, y + h + 0.08, y + h + 0.08, 0.17, stone.clone().multiplyScalar(1.1));
            }
            if (iron) {
                if (!stone) for (const p of posts(b.pts, 2.5)) { const y = H(p); obox(rest, null, [p[0] - 0.02, p[1]], [p[0] + 0.02, p[1]], y + foot - 0.1, y + foot - 0.1, y + h, y + h, 0.02, wood, NO_UV, undefined, [0, 2, 3, 4, 5]); }
                for (const [a, c] of pieces(b.pts, 3)) pane(net, rest, a, c, H(a), H(c), foot, h, wood);
                if (!b.gate) for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, b.on ? 0.11 : 0.08);
                continue;
            }
            const ps = posts(b.pts, metal ? 2.5 : 2);
            for (const p of ps) { const y = H(p) + foot; if (metal) obox(rest, null, [p[0] - 0.05, p[1]], [p[0] + 0.05, p[1]], y - 0.2, y - 0.2, y + h - foot, y + h - foot, 0.05, wood, NO_UV, undefined, [0, 2, 3, 4, 5]); else woodPost(rest, p, y - 0.2, y + h - foot, 0.05, wood); }
            const own = h - foot;
            const open = b.type === 'rails', rails = metal ? [0.15, 0.55, 0.97] : open ? [0.42, 0.88] : [0.3, 0.8], thick = open ? 0.06 : 0.04;
            for (const [a, c] of pieces(b.pts, 3)) {
                const ya = H(a) + foot, yc = H(c) + foot;
                for (const f of rails) obox(rest, null, a, c, ya + own * f - thick, yc + own * f - thick, ya + own * f + thick, yc + own * f + thick, metal ? 0.015 : 0.025, wood, metal ? NO_UV : { wood: firstOf(a, TIMBERS) + Math.round(f * 10) }, undefined, [0, 1, 2, 3]); // (its ends are in the posts, or against the next one's)
                if (metal || open) continue;
                if (b.type !== 'boards' && h <= CLOSED) woodPanes(false, rest, a, c, ya, yc, 0.08, own * 0.96, wood.clone().multiplyScalar(0.92));
                else { // boards edge to edge
                    const col = wood.clone().multiplyScalar(0.92);
                    woodPanes(true, rest, a, c, ya, yc, 0.08, own * 0.9, col);
                    obox(rest, null, a, c, ya + 0.08, yc + 0.08, ya + own * 0.9, yc + own * 0.9, 0.012, col, NO_UV, undefined, [0, 1]);
                }
            }
            if (!b.gate) for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, 0.08);
        } else if (b.kind === 'guard_rail') {
            const steel = hsl(0.55, 0.06, 0.62);
            for (const p of posts(b.pts, 2)) { const y = H(p); obox(rest, null, [p[0] - 0.06, p[1]], [p[0] + 0.06, p[1]], y - 0.2, y - 0.2, y + h - 0.05, y + h - 0.05, 0.06, steel.clone().multiplyScalar(0.8)); }
            for (const [a, c] of pieces(b.pts, 3)) {
                const ya = H(a), yc = H(c);
                obox(rest, col, a, c, ya + h - 0.33, yc + h - 0.33, ya + h, yc + h, 0.05, steel);
            }
        } else { // wall, retaining_wall
            const brick = b.material === 'brick', wooden = b.material === 'wood';
            const base = b.colour ? hex(b.colour) : brick ? paint(picked(0.03, 0.42, 0.42)) : wooden ? paint(picked(0.07, 0.3, 0.38)) : b.kind === 'retaining_wall' ? hsl(0.1, 0.04, 0.6) : hsl(0.08, 0.06, 0.55 + r() * 0.12);
            const hw = wooden ? 0.05 : b.kind === 'retaining_wall' ? 0.2 : 0.18;
            wall(b.pts, h, hw, base, !wooden, wooden ? 0 : laidOf(b.material, base));
            for (const [a, c] of pieces(b.pts, 6)) obox(null, col, a, c, H(a) - 0.3, H(c) - 0.3, H(a) + h, H(c) + h, hw);
        }
    }
}
