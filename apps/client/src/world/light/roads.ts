// The roads on the light ground: the roads of a far block's file (town/far/r<bx>_<by>.json, made by
// tools/pipeline/src/build-far-roads.ts) laid on a cell's ground as the tiles lay their carriageways
// (ground/roads.ts): each road a strip cut at the ground's own triangles, so it lies on what is drawn
// (never in it, never over it), ROAD_LIFT above it, in the tiles' vertex layout (ground/builder.ts), so
// it takes the tiles' road material: snow, wet, the lamps. A dashed middle line on a road of two lanes
// both ways. Pure: it runs in the light worker.

import { gridHeight } from '../../../../../packages/protocol/src/gridHeight.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import type { Laid } from './roadEnds.ts';
import { crossesOf, onPanel, panelMesh, type Crossing } from './crossings.ts';
import { GREY, post } from '../../crossings/post.ts';
import { Geo } from '../nature/geo.ts';

/** A road of a far block's file: kind, carriageway width (m), lanes, one way, gravel, bridge, points in dm. A bridge's
 *  `b` is its verdict on the light ground (tools/pipeline/src/far-bridges.ts): 'ground', its road lies on the ground;
 *  anything else (or 1, not judged), it keeps its gap. */
export type FarRoad = { k: string; w: number; l: number; o?: 1; g?: 1; b?: 1 | 'ground' | 'rail' | 'over' | 'dip' | 'ramp' | 'long'; p: number[];
    /** 'over' (a bridge over the line with ramps, banks.ts): its road's height (cm) and the roads down from it;
     *  'dip' (over a lake or a hollow): its road's height at its two ends (cm), the deck sloping between */
    y?: number; s?: { w: number; p: number[] }[]; d?: number[] };
/** A cell's roads as the ground's material draws them (ground/builder.ts SurfaceBuilder's attributes). */
export type RoadParts = { pos: Float32Array; nrm: Float32Array; col: Float32Array; tuv: Float32Array; srf: Float32Array; idx: Uint32Array };
export type RoadMesh = RoadParts & {
    /** its bridges' decks, piers and railings: drawn apart, as they throw a shadow (on the rails under them), or null */
    deck: RoadParts | null;
    /** what is solid of its bridges' decks (their tops and railings) and its level crossings (panels, posts), or null */
    solid: { v: Float32Array; i: Uint32Array } | null };

/** Heights above the ground (m), as the tiles' (ground/roads.ts ROAD_LIFT); the paint a little above. */
export const ROAD_LIFT = 0.06, PAINT_LIFT = 0.075;
/** What is solid of a cross's post: half its width (m). */
const POST_R = 0.07;
/** The middle line: its width and its dash and gap along the road (m), as on Swedish country roads. */
export const LINE_W = 0.15, DASH = 3, GAP = 9;
/** How far from a road a tree may stand (m beyond its edge): clear of the verge and of what one stands on at a bus
 *  stop (buses/stopPlace.ts). */
export const TREE_ROOM = 2.8;
// the tiles' colours (ground/roads.ts C), linear as three makes them from the same hex
const lin = (hex: string) => [1, 3, 5].map((k) => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
const ASPHALT = lin('#5b5c5e'), GRAVEL = lin('#8e8573'), TRACK = lin('#867961'), PAINT = lin('#ecebe4'), CONCRETE = lin('#a3a29c'), STONE = lin('#85827a'), UNDER = lin('#77766f'), STEEL = lin('#8d9196');
// ground/surf.ts SURF
const S_ASPHALT = 0, S_GRAVEL = 2, S_PLAIN = 3, S_PAINT = 4, S_GRANITE = 5;
/** A deck over the line: its slab under the road, the edge beam beyond the road, the kerb on it, the railing's top
 *  and its posts' spacing, a pier's thickness, the longest span between piers, a pier's room to a rail (m). */
/** The stone on a bank's front, a little above the ground (m). */
export const CONE_LIFT = 0.04;
export const SLAB = 0.8, BEAM = 0.45, KERB = 0.2, RAIL_TOP = 1.1, POSTS = 2, PIER = 0.8, SPAN = 30, PIER_ROOM = 3;

type XZ = [number, number];
/** A vertex of a strip being cut: where it is, how far along the road and across it. */
type V = { x: number; z: number; s: number; t: number };

/** A road's points in metres. */
export const pointsOf = (r: FarRoad): XZ[] => { const o: XZ[] = []; for (let k = 0; k + 1 < r.p.length; k += 2) o.push([r.p[k]! / 10, r.p[k + 1]! / 10]); return o; };

/** Does the road draw a middle line? Two lanes or more both ways, paved, not a service road or a track. */
export const middleLine = (r: FarRoad) => r.l >= 2 && !r.o && !r.g && r.k !== 'service' && r.k !== 'track';

/** The parts of a road's line `pts` left once `gaps` ([from, to] m along it) are taken out. */
export function withoutGaps(pts: XZ[], gaps: [number, number][]): { pts: XZ[]; s0: number }[] {
    if (!gaps.length) return [{ pts, s0: 0 }];
    const len: number[] = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = len[len.length - 1]!;
    const at = (s: number): XZ => {
        let i = 1;
        while (i < pts.length - 1 && len[i]! < s) i++;
        const a = pts[i - 1]!, b = pts[i]!, f = (s - len[i - 1]!) / Math.max(1e-9, len[i]! - len[i - 1]!);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const keep: [number, number][] = [];
    let from = 0;
    for (const [g0, g1] of [...gaps].sort((a, b) => a[0] - b[0])) {
        if (g0 > from) keep.push([from, Math.min(g0, total)]);
        from = Math.max(from, g1);
    }
    if (from < total) keep.push([from, total]);
    return keep.filter(([a, b]) => b - a > 0.5).map(([a, b]) => {
        const part: XZ[] = [at(a)];
        for (let i = 1; i < pts.length - 1; i++) if (len[i]! > a && len[i]! < b) part.push(pts[i]!);
        part.push(at(b));
        return { pts: part, s0: a };
    });
}

/** The strip of a line `w` m wide as quads (convex, in order along it; each segment's left half then its right), mitred
 *  at the bends; `s0` m along the road. `before` and `after`: a point of the road it goes on as at an end (roadEnds.ts),
 *  mitred towards it. */
export function strip(pts: XZ[], w: number, s0 = 0, before?: XZ, after?: XZ): V[][] {
    const n = pts.length, h = w / 2, L: V[] = [], R: V[] = [];
    let s = s0;
    for (let i = 0; i < n; i++) {
        if (i > 0) s += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        const norm = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
        const n1 = i > 0 ? norm(pts[i - 1]!, pts[i]!) : before ? norm(before, pts[i]!) : norm(pts[i]!, pts[i + 1]!);
        const n2 = i < n - 1 ? norm(pts[i]!, pts[i + 1]!) : after ? norm(pts[i]!, after) : n1;
        let mx = n1[0] + n2[0], mz = n1[1] + n2[1];
        const ml = Math.hypot(mx, mz);
        if (ml < 1e-6) { mx = n1[0]; mz = n1[1]; } else { mx /= ml; mz /= ml; }
        // the mitre's length, kept to twice the half width at sharp bends
        const k = Math.min(2, 1 / Math.max(0.5, mx * n1[0] + mz * n1[1]));
        const [x, z] = pts[i]!;
        L.push({ x: x + mx * h * k, z: z + mz * h * k, s, t: h });
        R.push({ x: x - mx * h * k, z: z - mz * h * k, s, t: -h });
    }
    // each segment in two halves, edge to middle line: the distance from the edge (the material's kerb, its grime
    // and its snow) rises to the middle instead of being the edges' 0 straight across
    const C = L.map((l, i) => ({ x: (l.x + R[i]!.x) / 2, z: (l.z + R[i]!.z) / 2, s: l.s, t: 0 }));
    const quads: V[][] = [];
    for (let i = 0; i + 1 < n; i++) quads.push([L[i]!, L[i + 1]!, C[i + 1]!, C[i]!], [C[i]!, C[i + 1]!, R[i + 1]!, R[i]!]);
    return quads;
}

/** The dashes of a middle line along a line, as quads. */
function dashes(pts: XZ[], s0: number): V[][] {
    const out: V[][] = [];
    let s = s0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-6) continue;
        const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * LINE_W / 2, nz = ux * LINE_W / 2;
        // the dashes that fall on this segment: from where each starts on the road's own count
        let d = Math.floor(s / (DASH + GAP)) * (DASH + GAP);
        for (; d < s + l; d += DASH + GAP) {
            const p = Math.max(d, s), q = Math.min(d + DASH, s + l);
            if (q - p < 0.05) continue;
            const pa: XZ = [a[0] + ux * (p - s), a[1] + uz * (p - s)], pb: XZ = [a[0] + ux * (q - s), a[1] + uz * (q - s)];
            out.push([
                { x: pa[0] + nx, z: pa[1] + nz, s: p, t: LINE_W / 2 }, { x: pb[0] + nx, z: pb[1] + nz, s: q, t: LINE_W / 2 },
                { x: pb[0] - nx, z: pb[1] - nz, s: q, t: -LINE_W / 2 }, { x: pa[0] - nx, z: pa[1] - nz, s: p, t: -LINE_W / 2 },
            ]);
        }
        s += l;
    }
    return out;
}

/** Sutherland-Hodgman: the part of convex polygon `poly` on the side of line a-b that `keep` is on. */
function clipHalf(poly: V[], a: XZ, b: XZ, keep: XZ): V[] {
    const side = (x: number, z: number) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const want = Math.sign(side(keep[0], keep[1]));
    const out: V[] = [];
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i]!, q = poly[(i + 1) % poly.length]!, sp = side(p.x, p.z) * want, sq = side(q.x, q.z) * want;
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) {
            const f = sp / (sp - sq);
            out.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, s: p.s + (q.s - p.s) * f, t: p.t + (q.t - p.t) * f });
        }
    }
    return out;
}

/** The cell's ground: `n` × `n` heights every `step` m from (x0, z0), split as the tiles' terrain (sampleGrid):
 *  each square's diagonal from (i, j) to (i + 1, j + 1). */
export type Ground = { x0: number; z0: number; step: number; n: number; heights: ArrayLike<number> };

/** The roads of a cell laid on its ground: `parts` each a line with its road and how far along it begins. */
export function roadMesh(g: Ground, parts: ({ r: FarRoad } & Laid)[], decks: { r: FarRoad; pts: XZ[]; y: number; y2?: number }[] = [],
    rails: ArrayLike<number> = [], ground: (x: number, z: number) => number = () => 0, cones: XZ[][] = [], crossings: Crossing[] = [], listed: readonly { x: number; z: number }[] = []): RoadMesh | null {
    const pos: number[] = [], nrm: number[] = [], col: number[] = [], tuv: number[] = [], srf: number[] = [], idx: number[] = [];
    const H = (i: number, j: number) => g.heights[j * g.n + i]!;
    /** Lays convex polygon `q` on the ground, `lift` above it, cut at the ground's triangles. */
    const lay = (q: V[], lift: number, c: [number, number, number], type: number, half: number) => {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const v of q) { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z); }
        const i0 = Math.max(0, Math.floor((minX - g.x0) / g.step)), i1 = Math.min(g.n - 2, Math.floor((maxX - g.x0) / g.step));
        const j0 = Math.max(0, Math.floor((minZ - g.z0) / g.step)), j1 = Math.min(g.n - 2, Math.floor((maxZ - g.z0) / g.step));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const ax = g.x0 + i * g.step, az = g.z0 + j * g.step, bx = ax + g.step, bz = az + g.step;
            // the square's two triangles: (i, j) (i, j+1) (i+1, j+1) and (i, j) (i+1, j+1) (i+1, j)
            for (const tri of [[[ax, az, H(i, j)], [ax, bz, H(i, j + 1)], [bx, bz, H(i + 1, j + 1)]], [[ax, az, H(i, j)], [bx, bz, H(i + 1, j + 1)], [bx, az, H(i + 1, j)]]] as const) {
                const [p, r, s] = tri;
                let poly = q;
                poly = clipHalf(poly, [p[0], p[1]], [r[0], r[1]], [s[0], s[1]]); if (poly.length < 3) continue;
                poly = clipHalf(poly, [r[0], r[1]], [s[0], s[1]], [p[0], p[1]]); if (poly.length < 3) continue;
                poly = clipHalf(poly, [s[0], s[1]], [p[0], p[1]], [r[0], r[1]]); if (poly.length < 3) continue;
                // the triangle's plane: y = p.y + gx (x - p.x) + gz (z - p.z)
                const ux = r[0] - p[0], uz = r[1] - p[1], uy = r[2] - p[2], vx = s[0] - p[0], vz = s[1] - p[1], vy = s[2] - p[2];
                const det = ux * vz - uz * vx;
                if (Math.abs(det) < 1e-9) continue;
                const gx = (uy * vz - vy * uz) / det, gz = (vy * ux - uy * vx) / det, nl = Math.hypot(gx, 1, gz);
                const base = pos.length / 3;
                for (const v of poly) {
                    pos.push(v.x, p[2] + gx * (v.x - p[0]) + gz * (v.z - p[1]) + lift, v.z);
                    nrm.push(-gx / nl, 1 / nl, -gz / nl);
                    col.push(c[0], c[1], c[2]);
                    tuv.push(v.x, v.z);
                    // type, roughness, distance from the road's edge (its rim shows dirt, snow)
                    srf.push(type, type === S_GRAVEL ? 1 : 0.92, Math.max(0, half - Math.abs(v.t)));
                }
                // a fan, wound to face up
                for (let k = 1; k + 1 < poly.length; k++) {
                    const A = poly[0]!, B = poly[k]!, C = poly[k + 1]!;
                    const up = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x) < 0;
                    if (up) idx.push(base, base + k, base + k + 1); else idx.push(base, base + k + 1, base + k);
                }
            }
        }
    };
    for (const { r, pts, s0, before, after } of parts) {
        if (pts.length < 2) continue;
        const c = r.g ? (r.k === 'track' ? TRACK : GRAVEL) : ASPHALT, type = r.g ? S_GRAVEL : S_ASPHALT;
        for (const q of strip(pts, r.w, s0, before, after)) lay(q, ROAD_LIFT, c, type, r.w / 2);
        if (middleLine(r)) for (const q of dashes(pts, s0)) {
            if (crossings.length && onPanel(crossings, (q[0]!.x + q[2]!.x) / 2, (q[0]!.z + q[2]!.z) / 2)) continue;
            lay(q, PAINT_LIFT, PAINT, S_PAINT, LINE_W / 2);
        }
    }
    // the stone under the decks' ends, laid on the banks' fronts as the roads are (lightWork.ts conesOf)
    for (const q of cones) lay(q.map(([x, z]) => ({ x, z, s: 0, t: 0 })), CONE_LIFT, STONE, S_GRANITE, 99);
    const d: Out = { pos: [], nrm: [], col: [], tuv: [], srf: [], idx: [] };
    const solid = deckMesh(decks, rails, ground, d);
    // level crossings (crossings.ts): the concrete panels in the track, level with the rails, each track's drawn by the
    // cell its crossing point is in; the crosses by the cell they stand in, on that cell's ground
    const size = (g.n - 1) * g.step, inCell = (x: number, z: number) => x >= g.x0 && x < g.x0 + size && z >= g.z0 && z < g.z0 + size;
    for (const cr of crossings) panelMesh(d, cr, (k) => inCell(cr.tracks[k]!.x, cr.tracks[k]!.z), solid);
    for (const cr of crossings) for (const c of crossesOf(cr, listed)) if (inCell(c.x, c.z)) {
        const o = new Geo(), at = d.pos.length / 3, y = gridHeight(g.heights, g.n, g.step, g.x0, g.z0, c.x, c.z);
        o.append(post(false, cr.tracks.length), [c.x, y, c.z], Math.atan2(c.fx, c.fz));
        for (let k = 0; k < o.pos.length; k += 3) { d.tuv.push(o.pos[k]! + o.pos[k + 1]!, o.pos[k + 2]! + o.pos[k + 1]!); d.srf.push(S_PLAIN, 0.6, 99); }
        for (const [to, from] of [[d.pos, o.pos], [d.nrm, o.nor], [d.col, o.col]] as const) for (const v of from) to.push(v);
        for (const k of o.idx) d.idx.push(at + k);
        const stem = new Geo(), n = solid.v.length / 3;
        stem.box([c.x - POST_R, y - 0.3, c.z - POST_R], [c.x + POST_R, y + 3, c.z + POST_R], GREY);
        for (const v of stem.pos) solid.v.push(v);
        for (const k of stem.idx) solid.i.push(n + k);
    }
    if (!idx.length && !d.idx.length) return null;
    const asParts = (o: Out): RoadParts => ({ pos: Float32Array.from(o.pos), nrm: Float32Array.from(o.nrm), col: Float32Array.from(o.col), tuv: Float32Array.from(o.tuv), srf: Float32Array.from(o.srf), idx: Uint32Array.from(o.idx) });
    return { ...asParts({ pos, nrm, col, tuv, srf, idx }), deck: d.idx.length ? asParts(d) : null,
        solid: solid.i.length ? { v: Float32Array.from(solid.v), i: Uint32Array.from(solid.i) } : null };
}

/** Is (x, z) on one of `roads` or within TREE_ROOM of its edge? (Trees are kept off them.) */
export function onRoad(roads: { pts: XZ[]; w: number }[], x: number, z: number): boolean {
    for (const r of roads) {
        const lim = r.w / 2 + TREE_ROOM;
        for (let i = 0; i + 1 < r.pts.length; i++) {
            const a = r.pts[i]!, b = r.pts[i + 1]!;
            if (Math.min(a[0], b[0]) - lim > x || Math.max(a[0], b[0]) + lim < x || Math.min(a[1], b[1]) - lim > z || Math.max(a[1], b[1]) + lim < z) continue;
            if (segDist(x, z, a, b) < lim) return true;
        }
    }
    return false;
}

type Out = { pos: number[]; nrm: number[]; col: number[]; tuv: number[]; srf: number[]; idx: number[] };
type V3 = [number, number, number];

/** Where a deck's line `pts` crosses the rails (segments x, y, z, x, y, z…): how far along, and the sine of the angle. */
export function railCrossings(pts: XZ[], rails: ArrayLike<number>): { s: number; sin: number }[] {
    const out: { s: number; sin: number }[] = [];
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i]!, q = pts[i + 1]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let k = 0; k + 5 < rails.length; k += 6) {
            const cx = rails[k]!, cz = rails[k + 2]!, dx = rails[k + 3]!, dz = rails[k + 5]!;
            const den = (q[0] - p[0]) * (dz - cz) - (q[1] - p[1]) * (dx - cx);
            if (Math.abs(den) < 1e-9) continue;
            const u = ((cx - p[0]) * (dz - cz) - (cz - p[1]) * (dx - cx)) / den, v = ((cx - p[0]) * (q[1] - p[1]) - (cz - p[1]) * (q[0] - p[0])) / den;
            if (u < 0 || u > 1 || v < 0 || v > 1) continue;
            const rl = Math.hypot(dx - cx, dz - cz) || 1;
            out.push({ s: s + l * u, sin: Math.abs(den) / ((l || 1) * rl) });
        }
        s += l;
    }
    return out;
}

/** Where along a deck of length L its piers stand: each side of the rails it crosses, PIER_ROOM from the nearest
 *  (square to the rails), then between those and its ends so that no span is longer than SPAN; none within 4 m of an
 *  end (its bank holds it there). `clear(s)`: may a pier stand s m along it (no rail within PIER_ROOM of any part)? */
export function piersOf(L: number, crossings: { s: number; sin: number }[], clear: (s: number) => boolean): number[] {
    const out: number[] = [];
    if (crossings.length) {
        const lo = Math.min(...crossings.map((c) => c.s - (PIER_ROOM + PIER / 2) / Math.max(0.2, c.sin)));
        const hi = Math.max(...crossings.map((c) => c.s + (PIER_ROOM + PIER / 2) / Math.max(0.2, c.sin)));
        for (const s of [lo, hi]) if (s > 4 && s < L - 4) out.push(s);
    }
    // fill the spans: from each end (or a pier) to the next, evenly, no span over SPAN
    const stops = [0, ...out.sort((a, b) => a - b), L];
    const all: number[] = [...out];
    for (let i = 0; i + 1 < stops.length; i++) {
        const a = stops[i]!, b = stops[i + 1]!;
        if (crossings.some((c) => c.s > a && c.s < b)) continue;      // the span over the rails stays open
        const n = Math.ceil((b - a) / SPAN);
        for (let k = 1; k < n; k++) all.push(a + ((b - a) * k) / n);
    }
    return all.filter((s) => s > 4 && s < L - 4 && clear(s)).sort((a, b) => a - b);
}

/** The decks of bridges over the line into `o` (the roads' one mesh); returns what is solid of them. */
function deckMesh(decks: { r: FarRoad; pts: XZ[]; y: number; y2?: number }[], rails: ArrayLike<number>, ground: (x: number, z: number) => number, o: Out) {
    const sv: number[] = [], si: number[] = [];
    const vert = (p: V3, n: V3, c: V3, type: number, edge: number) => {
        o.pos.push(p[0], p[1], p[2]); o.nrm.push(n[0], n[1], n[2]); o.col.push(c[0], c[1], c[2]); o.tuv.push(p[0] + p[1], p[2] + p[1]); o.srf.push(type, 0.95, edge);
        return o.pos.length / 3 - 1;
    };
    /** quad a b c d facing n; solid too when asked; drawn only when asked */
    const quad = (q: V3[], n: V3, c: V3, type: number, opts: { solid?: boolean; draw?: boolean; edges?: number[] } = {}) => {
        const [a, b, cc] = q, ux = b![0] - a![0], uy = b![1] - a![1], uz = b![2] - a![2], vx = cc![0] - a![0], vy = cc![1] - a![1], vz = cc![2] - a![2];
        const same = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
        const tris = same ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]];
        if (opts.draw !== false) {
            const k = q.map((p, i) => vert(p, n, c, type, opts.edges?.[i] ?? 99));
            for (const t of tris) o.idx.push(k[t[0]!]!, k[t[1]!]!, k[t[2]!]!);
        }
        if (opts.solid) { const base = sv.length / 3; for (const p of q) sv.push(p[0], p[1], p[2]); for (const t of tris) si.push(base + t[0]!, base + t[1]!, base + t[2]!); }
    };
    for (const d of decks) {
        const pts = d.pts, len: number[] = [0];
        for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
        const L = len[len.length - 1]!, half = d.r.w / 2, top = d.y + ROAD_LIFT, under = d.y - SLAB, edge = half + BEAM;
        // a deck over a dip slopes from its one end's height to the other's (one over the line is level)
        const off = (s: number) => ((d.y2 ?? d.y) - d.y) * (Math.min(Math.max(s, 0), L) / (L || 1));
        const c = d.r.g ? GRAVEL : ASPHALT, type = d.r.g ? S_GRAVEL : S_ASPHALT;
        const side = (i: number): XZ => {
            const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
            return [-dz / l, dx / l];
        };
        /** the point s m along it, `u` m to its side, at height y */
        const at = (s: number, u: number, y: number): V3 => {
            let i = 0;
            while (i + 2 < pts.length && len[i + 1]! < s) i++;
            const t = (s - len[i]!) / ((len[i + 1]! - len[i]!) || 1), [nx, nz] = side(i), [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
            return [ax + (bx - ax) * t + nx * u, y + off(s), az + (bz - az) * t + nz * u];
        };
        for (let i = 0; i + 1 < pts.length; i++) {
            const s0 = len[i]!, s1 = len[i + 1]!, [nx, nz] = side(i), up: V3 = [0, 1, 0];
            // the road, its two halves (the edge distance rising to the middle, as the ribbons'): solid
            quad([at(s0, half, top), at(s1, half, top), at(s1, 0, top), at(s0, 0, top)], up, c, type, { solid: true, edges: [0, 0, half, half] });
            quad([at(s0, 0, top), at(s1, 0, top), at(s1, -half, top), at(s0, -half, top)], up, c, type, { solid: true, edges: [half, half, 0, 0] });
            // the slab's underside, and the edge beams: their tops with the kerb, their faces
            quad([at(s0, edge, under), at(s1, edge, under), at(s1, -edge, under), at(s0, -edge, under)], [0, -1, 0], UNDER, S_PLAIN);
            for (const sg of [1, -1]) {
                const n: V3 = [nx * sg, 0, nz * sg], m: V3 = [-nx * sg, 0, -nz * sg];
                quad([at(s0, sg * half, top + KERB), at(s1, sg * half, top + KERB), at(s1, sg * edge, top + KERB), at(s0, sg * edge, top + KERB)], up, CONCRETE, S_PLAIN, { solid: true });
                quad([at(s0, sg * half, top), at(s1, sg * half, top), at(s1, sg * half, top + KERB), at(s0, sg * half, top + KERB)], m, CONCRETE, S_PLAIN);
                quad([at(s0, sg * edge, under), at(s1, sg * edge, under), at(s1, sg * edge, top + KERB), at(s0, sg * edge, top + KERB)], n, CONCRETE, S_PLAIN);
                // the railing: a thin rail on top (drawn), and a wall to its top (only solid: nobody walks off)
                const r0 = edge - 0.15;
                quad([at(s0, sg * r0, top + RAIL_TOP - 0.08), at(s1, sg * r0, top + RAIL_TOP - 0.08), at(s1, sg * r0, top + RAIL_TOP), at(s0, sg * r0, top + RAIL_TOP)], m, STEEL, S_GRANITE);
                quad([at(s0, sg * r0, top + RAIL_TOP - 0.08), at(s1, sg * r0, top + RAIL_TOP - 0.08), at(s1, sg * r0, top + RAIL_TOP), at(s0, sg * r0, top + RAIL_TOP)], n, STEEL, S_GRANITE);
                quad([at(s0, sg * r0, top + KERB), at(s1, sg * r0, top + KERB), at(s1, sg * r0, top + RAIL_TOP), at(s0, sg * r0, top + RAIL_TOP)], n, STEEL, S_GRANITE, { solid: true, draw: false });
            }
        }
        // the railings' posts
        for (let s = POSTS / 2; s < L; s += POSTS) for (const sg of [1, -1]) {
            const r0 = edge - 0.15, a = at(s - 0.04, sg * r0, 0), b = at(s + 0.04, sg * r0, 0), [nx, nz] = side(0);
            const lo = top + KERB + off(s), hi = top + RAIL_TOP - 0.08 + off(s);
            quad([[a[0], lo, a[2]], [b[0], lo, b[2]], [b[0], hi, b[2]], [a[0], hi, a[2]]], [nx * sg, 0, nz * sg], STEEL, S_GRANITE);
            quad([[a[0], lo, a[2]], [b[0], lo, b[2]], [b[0], hi, b[2]], [a[0], hi, a[2]]], [-nx * sg, 0, -nz * sg], STEEL, S_GRANITE);
        }
        // the piers: a wall across it, from below the ground to the slab, each side of the rails and along a long span
        const clear = (s: number) => [-edge, 0, edge].every((u) => { const p = at(s, u, 0); return !nearRail(rails, p[0], p[2], PIER_ROOM + PIER / 2); });
        for (const s of piersOf(L, railCrossings(pts, rails), clear)) {
            const a = at(s - PIER / 2, 0, 0), b = at(s + PIER / 2, 0, 0), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
            const w = edge - 0.6, g0 = Math.min(ground(at(s, -w, 0)[0], at(s, -w, 0)[2]), ground(at(s, w, 0)[0], at(s, w, 0)[2]), ground(at(s, 0, 0)[0], at(s, 0, 0)[2])) - 1;
            const P = (along: number, u: number, y: number): V3 => { const p = at(s, u, y); return [p[0] + ux * along, y, p[2] + uz * along]; };
            const h = PIER / 2, ut = under + off(s);
            quad([P(-h, -w, g0), P(-h, w, g0), P(-h, w, ut), P(-h, -w, ut)], [-ux, 0, -uz], CONCRETE, S_PLAIN);
            quad([P(h, -w, g0), P(h, w, g0), P(h, w, ut), P(h, -w, ut)], [ux, 0, uz], CONCRETE, S_PLAIN);
            const [nx, nz] = side(0);
            for (const sg of [1, -1]) quad([P(-h, sg * w, g0), P(h, sg * w, g0), P(h, sg * w, ut), P(-h, sg * w, ut)], [nx * sg, 0, nz * sg], CONCRETE, S_PLAIN);
        }
    }
    return { v: sv, i: si };
}

/** Is a rail (segments x, y, z, x, y, z…) within `max` m of (x, z)? */
function nearRail(rails: ArrayLike<number>, x: number, z: number, max: number): boolean {
    for (let k = 0; k + 5 < rails.length; k += 6) {
        const ax = rails[k]!, az = rails[k + 2]!, bx = rails[k + 3]!, bz = rails[k + 5]!, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
        const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < max) return true;
    }
    return false;
}
