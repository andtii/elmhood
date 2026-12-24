// The roads on the light ground: the roads of a far block's file (town/far/r<bx>_<by>.json, made by
// tools/pipeline/src/build-far-roads.ts) laid on a cell's ground as the tiles lay their carriageways
// (ground/roads.ts): each road a strip cut at the ground's own triangles, so it lies on what is drawn
// (never in it, never over it), ROAD_LIFT above it, in the tiles' vertex layout (ground/builder.ts), so
// it takes the tiles' road material: snow, wet, the lamps. A dashed middle line on a road of two lanes
// both ways. Pure: it runs in the light worker.

import { MAIN_ROAD, isSalted } from '../ground/asphalt.ts';
import { SALTED, SURF } from '../ground/surf.ts';
import { gridHeight } from '../../../../../packages/protocol/src/gridHeight.ts';
import { lineDist, segDist } from '../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { onTriangles } from '../ground/cut.ts';
import { strip, type V, type XZ } from '../ground/strip.ts';
import { besideAt, shaped, type Beside, type Laid, type Shaped } from './roadEnds.ts';
import { across, GRAVEL as LOOSE } from '../ground/wheelTracks.ts';
import { GRAVEL as SNOWY, lying } from '../ground/plough.ts';
import { EDGE, POST, SHOULDER, edgeLined, edgePost, hasPosts, hasStakes, lin, shoulderOf, snowStake, STAKE } from './roadLook.ts';
import { CRACK, NEW, NEW_ROUGH, TAR, TAR_ROUGH, crackPieces, mendPieces, mendsOf } from '../ground/mends.ts';
import { crossesOf, onPanel, panelMesh, type Crossing } from './crossings.ts';
import { GREY, post } from '../../crossings/post.ts';
import { Geo } from '../nature/geo.ts';
import type { Place } from './farms.ts';
import type { CountrySign } from './countrySigns.ts';
import { YIELD_TOP, yieldPost } from '../props/signModel.ts';
import { thingModel } from '../gardens/models.ts';

/** A road of a far block's file: kind, carriageway width (m), lanes, one way, gravel, bridge, points in dm. A bridge's
 *  `b` is its verdict on the light ground (tools/pipeline/src/far-bridges.ts): 'ground', its road lies on the ground;
 *  anything else (or 1, not judged), it keeps its gap. */
export type FarRoad = { k: string; w: number; l: number; o?: 1; g?: 1; /** how wide the file has it, where it is drawn narrower (roadLook.ts) */ full?: number; b?: 1 | 'ground' | 'rail' | 'over' | 'dip' | 'ramp' | 'long'; p: number[];
    /** 'over' (a bridge over the line with ramps, banks.ts): its road's height (cm) and the roads down from it;
     *  'dip' (over a lake or a hollow): its road's height at its two ends (cm), the deck sloping between */
    y?: number; s?: { w: number; p: number[] }[]; d?: number[] };
/** A cell's roads as the ground's material draws them (ground/builder.ts SurfaceBuilder's attributes). */
export type RoadParts = { pos: Float32Array; nrm: Float32Array; col: Float32Array; tuv: Float32Array; srf: Float32Array; idx: Uint32Array };
export type RoadMesh = RoadParts & {
    /** its bridges' decks, piers and railings: drawn apart, as they throw a shadow (on the rails under them), or null */
    deck: RoadParts | null;
    /** the crosses at its level crossings and the give-way signs, which shine back at one's lamps, or null */
    crosses: RoadParts | null;
    /** what is solid of its bridges' decks (their tops and railings) and its level crossings (panels, posts), or null */
    solid: { v: Float32Array; i: Uint32Array } | null };

/** Heights above the ground (m), as the tiles' (ground/roads.ts ROAD_LIFT); the paint a little above. */
export const ROAD_LIFT = 0.06, PAINT_LIFT = 0.075;
/** Gravel lies so much under the asphalt it comes out on, and the gravel along a road's edge just over the grass (m). */
export const UNDER_ASPHALT = 0.012, SHOULDER_LIFT = 0.04;
/** What has been mended lies as high as the paint, which it keeps clear of: lower it would flicker from high up, as it is
 *  all one mesh. And how rough the road's own asphalt is, which tells the two apart. */
export const MEND_LIFT = PAINT_LIFT, ROAD_ROUGH = 0.92;
/** Nothing else stands along a road so near a level crossing (m from its middle). */
const BY_RAILS = 12;
/** What is solid of a cross's post: half its width (m). */
const POST_R = 0.07, YIELD_R = 0.04;
/** The middle line: its width and its dash and gap along the road (m), as on Swedish country roads. */
export const LINE_W = 0.15, DASH = 3, GAP = 9;
/** A yard's gravel lies so high over the ground (m), and has a rim so wide. */
const YARD_LIFT = 0.04, RIM = 1.6;
/** How far from a road a tree may stand (m beyond its edge): clear of the verge and of what one stands on at a bus
 *  stop (buses/stopPlace.ts). */
export const TREE_ROOM = 2.8;
// the tiles' colours (ground/roads.ts C), linear as three makes them from the same hex
const ASPHALT = lin(MAIN_ROAD), GRAVEL = lin('#8e8573'), YARD = lin('#8b8069'), YARD_RIM = lin('#737a50'), PAINT = lin('#ecebe4'), CONCRETE = lin('#a3a29c'), STONE = lin('#85827a'), UNDER = lin('#77766f'), STEEL = lin('#8d9196'), TARRED = lin(TAR), FRESH = lin(NEW);
/** A road's asphalt: salted in winter or not. */
const asphaltOf = (r: FarRoad) => S_ASPHALT + (isSalted(r.k) ? SALTED : 0);
type RGB = [number, number, number];
/** A corner with a colour of its own, and how much snow may lie on it (plough.ts). */
type Look = V & { c?: RGB; snow?: number };
// ground/surf.ts SURF
const S_ASPHALT = SURF.asphalt, S_GRAVEL = 2, S_PLAIN = 3, S_PAINT = 4, S_GRANITE = 5;
/** A deck over the line: its slab under the road, the edge beam beyond the road, the kerb on it, the railing's top
 *  and its posts' spacing, a pier's thickness, the longest span between piers, a pier's room to a rail (m). */
/** The stone on a bank's front, a little above the ground (m). */
export const CONE_LIFT = 0.04;
export const SLAB = 0.8, BEAM = 0.45, KERB = 0.2, RAIL_TOP = 1.1, POSTS = 2, PIER = 0.8, SPAN = 30, PIER_ROOM = 3;

/** A road's points in metres. */
export const pointsOf = (r: FarRoad): XZ[] => { const o: XZ[] = []; for (let k = 0; k + 1 < r.p.length; k += 2) o.push([r.p[k]! / 10, r.p[k + 1]! / 10]); return o; };

/** Does the road draw a middle line? Two lanes or more both ways, paved, not a small one (roadLook.ts), a service road or a track. */
export const middleLine = (r: FarRoad) => r.l >= 2 && !r.o && !r.g && !r.full && r.k !== 'service' && r.k !== 'track';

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

/** Dashes along a line as quads: `off` m to its left, `w` wide, `dash` long and `gap` apart. The middle line's when none is said. */
function dashes(pts: readonly XZ[], s0: number, off = 0, w = LINE_W, dash = DASH, gap = GAP): V[][] {
    const out: V[][] = [];
    let s = s0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-6) continue;
        const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * w / 2, nz = ux * w / 2;
        // the dashes that fall on this segment: from where each starts on the road's own count
        let d = Math.floor(s / (dash + gap)) * (dash + gap);
        for (; d < s + l; d += dash + gap) {
            const p = Math.max(d, s), q = Math.min(d + dash, s + l);
            if (q - p < 0.05) continue;
            const pa: XZ = [a[0] + ux * (p - s) - uz * off, a[1] + uz * (p - s) + ux * off], pb: XZ = [a[0] + ux * (q - s) - uz * off, a[1] + uz * (q - s) + ux * off];
            out.push([
                { x: pa[0] + nx, z: pa[1] + nz, s: p, t: w / 2 }, { x: pb[0] + nx, z: pb[1] + nz, s: q, t: w / 2 },
                { x: pb[0] - nx, z: pb[1] - nz, s: q, t: -w / 2 }, { x: pa[0] - nx, z: pa[1] - nz, s: p, t: -w / 2 },
            ]);
        }
        s += l;
    }
    return out;
}

/** The cell's ground: `n` × `n` heights every `step` m from (x0, z0), split as the tiles' terrain (sampleGrid):
 *  each square's diagonal from (i, j) to (i + 1, j + 1). */
export type Ground = { x0: number; z0: number; step: number; n: number; heights: ArrayLike<number> };

/** Put a model into the same surface batch as the nearby roads. */
function appendGeo(d: Out, o: Geo, roughness: number) {
    const at = d.pos.length / 3;
    for (let k = 0; k < o.pos.length; k += 3) { d.tuv.push(o.pos[k]! + o.pos[k + 1]!, o.pos[k + 2]! + o.pos[k + 1]!); d.srf.push(S_PLAIN, roughness, 99); }
    for (const [to, from] of [[d.pos, o.pos], [d.nrm, o.nor], [d.col, o.col]] as const) for (const v of from) to.push(v);
    for (const k of o.idx) d.idx.push(at + k);
}

/** `l` as far as to where it first comes in (`inside`: on the yard), a metre in on it, with a point 4 m before; `stop`: how far along it comes in. */
function withPoint(l: Shaped, inside: (p: XZ) => boolean): Shaped & { stop: number } {
    const pts: XZ[] = [], w: number[] = [];
    let s = l.s0;
    for (let i = 0; i < l.pts.length; i++) {
        const a = l.pts[i]!, b = l.pts[i + 1];
        pts.push(a); w.push(l.w[i]!);
        if (!b) break;
        const n = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (u: number): XZ => [a[0] + ((b[0] - a[0]) * u) / n, a[1] + ((b[1] - a[1]) * u) / n];
        for (let u = 0; u < n; u += 0.5) if (inside(at(u))) {
            const stop = s + u;
            for (const q of [u - 4, u, u + 1]) if (q > 0.1) { pts.push(at(q)); w.push(l.w[i]! + ((l.w[i + 1]! - l.w[i]!) * q) / n); }
            return { ...l, pts, w, stop, after: undefined, last: undefined };
        }
        s += n;
    }
    return { ...l, pts, w, stop: Infinity };
}

/** The roads of a cell laid on its ground: `parts` each a line with its road and how far along it begins. */
export function roadMesh(g: Ground, parts: ({ r: FarRoad } & Laid)[], decks: { r: FarRoad; pts: XZ[]; y: number; y2?: number }[] = [],
    rails: ArrayLike<number> = [], ground: (x: number, z: number) => number = () => 0, cones: XZ[][] = [], crossings: Crossing[] = [], listed: readonly { x: number; z: number }[] = [], places: readonly Place[] = [], yields: readonly CountrySign[] = [], details?: Geo, winter = false): RoadMesh | null {
    const pos: number[] = [], nrm: number[] = [], col: number[] = [], tuv: number[] = [], srf: number[] = [], idx: number[] = [];
    const all: Out = { pos, nrm, col, tuv, srf, idx }, size = (g.n - 1) * g.step, inCell = (x: number, z: number) => x >= g.x0 && x < g.x0 + size && z >= g.z0 && z < g.z0 + size;
    /** Stands `o` on the ground at (x, z), its front turned to `yaw`. */
    const stand = (to: Out, o: Geo, x: number, z: number, yaw: number) => {
        const m = new Geo(), y = gridHeight(g.heights, g.n, g.step, g.x0, g.z0, x, z);
        m.append(o, [x, y, z], yaw);
        appendGeo(to, m, .6);
        return y;
    };
    const samples = { step: g.step, n: g.n, origin: [g.x0, g.z0] as const, heights: g.heights };
    /** Lays convex polygon `q` on the ground, `lift` above it, cut at the ground's triangles. */
    const lay = (q: Look[], lift: number, c: [number, number, number], type: number, half: number, rough = type === S_GRAVEL ? 1 : ROAD_ROUGH, edge?: (x: number, z: number) => number) => {
        onTriangles(samples, q.map((v) => [v.x, 0, v.z, v.t, ...(v.c ?? c), v.snow ?? -1]), (poly, gx, gz) => {
            const base = pos.length / 3, nl = Math.hypot(gx, 1, gz);
            for (const [x, y, z, t, cr, cg, cb, snow] of poly as [number, number, number, number, number, number, number, number][]) {
                pos.push(x, y + lift, z);
                nrm.push(-gx / nl, 1 / nl, -gz / nl);
                col.push(cr, cg, cb);
                tuv.push(x, z);
                // type, roughness, distance from the road's edge (its rim shows dirt, snow), or how much snow may lie there
                srf.push(type, rough, snow! >= 0 ? lying(snow!) : Math.max(0, half - (edge ? edge(x, z) : Math.abs(t))));
            }
            // a fan, wound to face up
            for (let k = 1; k + 1 < poly.length; k++) {
                const A = poly[0]!, B = poly[k]!, C = poly[k + 1]!;
                const up = (B[0]! - A[0]!) * (C[2]! - A[2]!) - (B[2]! - A[2]!) * (C[0]! - A[0]!) < 0;
                if (up) idx.push(base, base + k, base + k + 1); else idx.push(base, base + k + 1, base + k);
            }
        });
    };
    /** Its mends and cracks (ground/mends.ts), as on the towns' streets: within the cell, on this road alone, off the panels of a level crossing. */
    const mended = (r: FarRoad, pts: XZ[]) => {
        const end = (g.n - 1) * g.step - 0.1, half = r.w / 2, off = (x: number, z: number) => lineDist(pts, x, z);
        const free = ([x, z]: XZ) => x > g.x0 + 0.1 && x < g.x0 + end && z > g.z0 + 0.1 && z < g.z0 + end && off(x, z) < half - 0.1 && !onPanel(crossings, x, z)
            && !parts.some((o) => o.pts !== pts && o.pts.length > 1 && lineDist(o.pts, x, z) < o.r.w / 2);
        const { mends, cracks } = mendsOf({ pts, width: r.w, edge: `${r.k}${r.p[0]},${r.p[1]};${Math.round(pts[0]![0])},${Math.round(pts[0]![1])}`, lined: middleLine(r), country: true }, [], free);
        const flat = (poly: number[][]): V[] => poly.map(([x, , z]) => ({ x: x!, z: z!, s: 0, t: 0 }));
        for (const p of mends.flatMap(mendPieces)) lay(flat(p.poly), MEND_LIFT, p.new === undefined ? TARRED : ASPHALT.map((c, k) => c + (FRESH[k]! - c) * p.new!) as [number, number, number], asphaltOf(r), half, p.new === undefined ? TAR_ROUGH : NEW_ROUGH, off);
        for (const p of cracks.flatMap(crackPieces)) lay(flat(p), MEND_LIFT, ASPHALT.map((c, k) => c + (TARRED[k]! - c) * CRACK) as [number, number, number], asphaltOf(r), half, NEW_ROUGH, off);
    };
    /** A way of gravel, `w` wide, with what cars have made of it across it (ground/wheelTracks.ts), `worn` 0..1 so far along it. */
    const gravel = (quads: V[][], w: number, lift: number, worn: (s: number) => number) => {
        const lanes = across(w), half = lanes[lanes.length - 1]![0], mix = (a: number, b: number, k: number) => a + (b - a) * k;
        for (const [i, q] of quads.entries()) {
            const [o0, o1, c1, c0] = i % 2 ? [q[3]!, q[2]!, q[1]!, q[0]!] : [q[0]!, q[1]!, q[2]!, q[3]!];
            const at = (c: V, o: V, k: number): Look => {
                const [m, tone, snow] = lanes[k]!, f = m / half, how = k === lanes.length - 1 ? 1 : worn(c.s);
                return { x: c.x + (o.x - c.x) * f, z: c.z + (o.z - c.z) * f, s: c.s, t: o.t * f, c: [mix(LOOSE.r, tone.r, how), mix(LOOSE.g, tone.g, how), mix(LOOSE.b, tone.b, how)], snow: mix(SNOWY.open, snow, how) };
            };
            for (let k = 0; k + 1 < lanes.length; k++) lay([at(c0, o0, k), at(c1, o1, k), at(c1, o1, k + 1), at(c0, o0, k + 1)], lift, YARD, S_GRAVEL, half);
        }
    };
    /** The strip of a line shaped at its ends (roadEnds.ts), as far as the cell sees it. */
    const laid = (l: Shaped): V[][] => {
        const q = strip(l.pts, l.w, l.s0, l.before, l.after), n = q.length, to = (v: V, c: XZ): V => ({ ...v, x: c[0], z: c[1] });
        if (l.first) { q[0]![0] = to(q[0]![0]!, l.first[0]); q[1]![3] = to(q[1]![3]!, l.first[1]); }
        if (l.last) { q[n - 2]![1] = to(q[n - 2]![1]!, l.last[0]); q[n - 1]![2] = to(q[n - 1]![2]!, l.last[1]); }
        return q;
    };
    /** The points of a line that are in the cell or just outside it. */
    const nearby = (pts: XZ[], s0: number): { pts: XZ[]; s0: number } | null => {
        let i0 = -1, i1 = -1, s = s0, from = s0;
        for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i]!, b = pts[i + 1]!;
            if (Math.max(a[0], b[0]) > g.x0 - 12 && Math.min(a[0], b[0]) < g.x0 + size + 12 && Math.max(a[1], b[1]) > g.z0 - 12 && Math.min(a[1], b[1]) < g.z0 + size + 12) { if (i0 < 0) { i0 = i; from = s; } i1 = i + 1; }
            s += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        return i0 < 0 ? null : { pts: pts.slice(i0, i1 + 1), s0: from };
    };
    const ways = places.flatMap((p) => (p.way?.on ? [p.way as Place['way'] & { on: NonNullable<NonNullable<Place['way']>['on']> }] : []));
    for (const part of parts) {
        const { r, pts } = part;
        if (pts.length < 2) continue;
        const line = shaped(part, r.w), quads = laid(line), half = r.w / 2, end = line.s0 + line.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line.pts[i]![0], p[1] - line.pts[i]![1]), 0);
        if (r.g) gravel(quads, r.w, ROAD_LIFT - UNDER_ASPHALT, (s) => Math.min(1, line.first ? (s - line.s0) / 6 : 1, line.last ? (end - s) / 6 : 1));
        else for (const q of quads) lay(q, ROAD_LIFT, ASPHALT, asphaltOf(r), half);
        const near = nearby(line.pts, line.s0);
        if (!near) continue;
        if (middleLine(r)) for (const q of dashes(near.pts, near.s0)) {
            if (crossings.length && onPanel(crossings, (q[0]!.x + q[2]!.x) / 2, (q[0]!.z + q[2]!.z) / 2)) continue;
            lay(q, PAINT_LIFT, PAINT, S_PAINT, LINE_W / 2);
        }
        if (r.g) continue;
        if (r.w >= 4) mended(r, pts);
        // along its edges, but where another road or a way in comes out on it (its own mouth has none either)
        const beside: Beside[] = [...part.beside ?? [], ...ways.filter((w) => w.on.r === r).map((w) => besideAt(w.on.s, w.on.u, w.on.d, half, w.w))], wide = shoulderOf(r);
        for (const side of [1, -1] as const) {
            const gaps = [...beside.filter((b) => b.side !== -side).map((b): [number, number] => [b.s - b.half, b.s + b.half]), ...(line.first ? [[line.s0 - 1, line.s0 + 7] as [number, number]] : []), ...(line.last ? [[end - 7, end + 1] as [number, number]] : [])], open = (s: number) => !gaps.some(([a, b]) => s > a && s < b);
            if (wide) for (const piece of withoutGaps(near.pts, gaps.map(([a, b]): [number, number] => [a - near.s0, b - near.s0]).filter(([, b]) => b > 0))) {
                const before = piece.s0 < 0.01 && near.s0 === line.s0 ? line.before : undefined, last = piece.pts[piece.pts.length - 1]!, to = line.pts[line.pts.length - 1]!, after = last[0] === to[0] && last[1] === to[1] ? line.after : undefined;
                const inner = strip(piece.pts, r.w, 0, before, after), outer = strip(piece.pts, r.w + 2 * wide, 0, before, after);
                for (let i = side > 0 ? 0 : 1; i < inner.length; i += 2) {
                    const [a, b] = side > 0 ? [0, 1] : [3, 2], v = (q: V[], k: number, o: 0 | 1) => ({ ...q[k]!, t: o * wide, c: SHOULDER[o] });
                    lay([v(inner[i]!, a!, 0), v(inner[i]!, b!, 0), v(outer[i]!, b!, 1), v(outer[i]!, a!, 1)], SHOULDER_LIFT, SHOULDER[0], S_GRAVEL, wide);
                }
            }
            if (edgeLined(r)) for (const q of dashes(near.pts, near.s0, side * (half - EDGE.in), EDGE.w, EDGE.dash, EDGE.gap)) {
                if (open(q[0]!.s) && open(q[1]!.s) && !onPanel(crossings, q[0]!.x, q[0]!.z)) lay(q, PAINT_LIFT, PAINT, S_PAINT, EDGE.w / 2);
            }
            /** What stands along this edge, `out` m from the asphalt, one every `every` m from `first` m along the road on: not in a mouth, by a sign, at the rails or on another road. */
            const along = (every: number, first: number, out: number, put: (x: number, z: number, yaw: number, k: number) => void) => {
                for (let i = 0, s = near.s0; i + 1 < near.pts.length; i++) {
                    const a = near.pts[i]!, b = near.pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, o = side * (half + out);
                    for (let k = first + Math.ceil((s - first) / every) * every; k < s + l; k += every) {
                        const x = a[0] + ux * (k - s) - uz * o, z = a[1] + uz * (k - s) + ux * o;
                        if (open(k) && inCell(x, z) && !yields.some((q) => Math.hypot(q.x - x, q.z - z) < 4) && !crossings.some((c) => Math.hypot(c.x - x, c.z - z) < BY_RAILS) && !parts.some((q) => q.r !== r && q.pts.length > 1 && lineDist(q.pts, x, z) < q.r.w / 2 + 1)) put(x, z, Math.atan2(ux, uz), k);
                    }
                    s += l;
                }
            };
            if (hasPosts(r)) along(POST.every, 0, POST.out, (x, z, yaw) => stand(all, edgePost(), x, z, yaw));
            if (winter && hasStakes(r)) along(STAKE.every, STAKE.first, STAKE.out, (x, z, yaw, k) => stand(all, snowStake((k * 0.618 + (side > 0 ? 0.37 : 0)) % 1), x, z, yaw));
        }
    }
    // the yards and the ways in to them (farms.ts), under the roads they come from; a yard's rim, where grass comes into the gravel, is RIM wide
    for (const { yard, way, post: box } of places) {
        if (box && inCell(box.x, box.z)) stand(all, thingModel('mailbox', box.v).rest, box.x, box.z, box.yaw);
        if (yard) {
            const c = yard.reduce(([x, z], p) => [x + p[0] / yard.length, z + p[1] / yard.length] as const, [0, 0] as readonly [number, number]);
            const inner = yard.map((p): XZ => { const l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, k = Math.min(0.6, RIM / l); return [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k]; });
            const v = (p: XZ, edge: number) => ({ x: p[0], z: p[1], s: 0, t: RIM - edge, c: edge ? YARD : YARD_RIM, snow: edge ? SNOWY.open : SNOWY.side });
            lay(inner.map((p) => v(p, RIM)), YARD_LIFT, YARD, S_GRAVEL, RIM);
            yard.forEach((p, i) => { const j = (i + 1) % yard.length; lay([v(p, 0), v(yard[j]!, 0), v(inner[j]!, RIM), v(inner[i]!, RIM)], YARD_LIFT, YARD, S_GRAVEL, RIM); });
        }
        if (way) {
            // from the road in: its mouth, two wheel tracks with grass between them, all gravel again on the yard
            const out = way.pts.slice().reverse(), at = (p: XZ) => !!yard && inRing(yard, ...p);
            const part: Laid = { pts: way.on ? [way.on.q, ...out] : out, s0: 0, ...(way.on ? { start: { mouth: { arms: [way.on.u, [-way.on.u[0], -way.on.u[1]]] as XZ[], half: way.on.r.w / 2, of: [way.on.r] } } } : {}) };
            const line = withPoint(shaped(part, way.w), at), first = line.s0, stop = line.stop;
            gravel(laid(line), way.w, YARD_LIFT + 0.008, (s) => Math.max(0, Math.min(1, (s - first) / 5, (stop - s) / 4)));
        }
    }
    // the stone under the decks' ends, laid on the banks' fronts as the roads are (lightWork.ts conesOf)
    for (const q of cones) lay(q.map(([x, z]) => ({ x, z, s: 0, t: 0 })), CONE_LIFT, STONE, S_GRANITE, 99);
    const d: Out = { pos: [], nrm: [], col: [], tuv: [], srf: [], idx: [] };
    const solid = deckMesh(decks, rails, ground, d, (x, z) => (inCell(x, z) ? gridHeight(g.heights, g.n, g.step, g.x0, g.z0, x, z) : ground(x, z)));
    // level crossings (crossings.ts): the concrete panels in the track, level with the rails, each track's drawn by the
    // cell its crossing point is in; the crosses by the cell they stand in, on that cell's ground
    const signs: Out = { pos: [], nrm: [], col: [], tuv: [], srf: [], idx: [] };
    for (const cr of crossings) panelMesh(d, cr, (k) => inCell(cr.tracks[k]!.x, cr.tracks[k]!.z), solid,
        { at: (x, z) => gridHeight(g.heights, g.n, g.step, g.x0, g.z0, x, z) + ROAD_LIFT, c: cr.loose ? GRAVEL : ASPHALT, type: cr.loose ? S_GRAVEL : S_ASPHALT });
    /** A post up to `top` that one walks into, not through. */
    const stops = (x: number, y: number, z: number, top: number, r: number) => {
        const stem = new Geo(), n = solid.v.length / 3;
        stem.box([x - r, y - 0.3, z - r], [x + r, y + top, z + r], GREY);
        for (const v of stem.pos) solid.v.push(v);
        for (const k of stem.idx) solid.i.push(n + k);
    };
    for (const cr of crossings) for (const c of crossesOf(cr, listed)) if (inCell(c.x, c.z)) stops(c.x, stand(signs, post(false, cr.tracks.length), c.x, c.z, Math.atan2(c.fx, c.fz)), c.z, 3, POST_R);
    // the give-way signs, in the same mesh: their red and yellow shine back as the crosses' do
    for (const s of yields) if (inCell(s.x, s.z)) stops(s.x, stand(signs, yieldPost(), s.x, s.z, s.yaw), s.z, YIELD_TOP, YIELD_R);
    if (details?.count) appendGeo(all, details, .95);
    if (!idx.length && !d.idx.length && !signs.idx.length) return null;
    const asParts = (o: Out): RoadParts => ({ pos: Float32Array.from(o.pos), nrm: Float32Array.from(o.nrm), col: Float32Array.from(o.col), tuv: Float32Array.from(o.tuv), srf: Float32Array.from(o.srf), idx: Uint32Array.from(o.idx) });
    return { ...asParts({ pos, nrm, col, tuv, srf, idx }), deck: d.idx.length ? asParts(d) : null, crosses: signs.idx.length ? asParts(signs) : null,
        solid: solid.i.length ? { v: Float32Array.from(solid.v), i: Uint32Array.from(solid.i) } : null };
}

/** Is (x, z) on one of `roads` or within TREE_ROOM of its edge? With `trees`, as far from it as its trees stand (roadLook.ts vergeOf). */
export function onRoad(roads: { pts: XZ[]; w: number; trees?: number }[], x: number, z: number, trees = false): boolean {
    for (const r of roads) {
        const lim = r.w / 2 + (trees ? r.trees ?? TREE_ROOM : TREE_ROOM);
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

/** The asphalt between a deck's end and the road reaches so far out on the road (m). */
const LAP = 1.4;
/** The ends of a deck's line `pts` that a road comes down from, with its way from there: a bridge over the line's (`FarRoad.s`). */
export function meetsAt(r: FarRoad, pts: XZ[]): [XZ, number, number][] {
    return (r.s ?? []).flatMap(({ p }): [XZ, number, number][] => {
        const x = p[0]! / 10, z = p[1]! / 10, e = [pts[0]!, pts[pts.length - 1]!].find((q) => Math.hypot(q[0] - x, q[1] - z) < 0.3);
        if (!e || p.length < 6) return [];
        const dx = p[3]! / 10 - x, dz = p[4]! / 10 - z, l = Math.hypot(dx, dz) || 1;
        return [[e, dx / l, dz / l]];
    });
}

/** The decks of bridges over the line into `o` (the roads' one mesh); returns what is solid of them. */
function deckMesh(decks: { r: FarRoad; pts: XZ[]; y: number; y2?: number }[], rails: ArrayLike<number>, ground: (x: number, z: number) => number, o: Out, drawn = ground) {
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
        const c = d.r.g ? GRAVEL : ASPHALT, type = d.r.g ? S_GRAVEL : asphaltOf(d.r);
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
        // where the road comes up to it at a slant or a little lower than it, asphalt from the deck's end down to the road: no wedge of grass between them
        for (const [e, dx, dz] of meetsAt(d.r, pts)) {
            const far: XZ = [e[0] + dx * LAP, e[1] + dz * LAP], [nx, nz] = side(e === pts[0] ? 0 : pts.length - 1), g = -nx * dz + nz * dx > 0 ? 1 : -1, y = d.y + off(e === pts[0] ? 0 : L) + ROAD_LIFT;
            const on = (u: number): V3 => [e[0] + nx * u * g, y, e[1] + nz * u * g], out = (u: number): V3 => { const x = far[0] - dz * u, z = far[1] + dx * u; return [x, drawn(x, z) + ROAD_LIFT + 0.012, z]; };
            for (const [a, b] of [[half, 0], [0, -half]] as const) quad([on(a), out(a), out(b), on(b)], [0, 1, 0], c, type, { edges: [a, a, b, b].map((u) => half - Math.abs(u)) });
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
