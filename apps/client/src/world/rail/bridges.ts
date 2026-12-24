// The railway's own bridges (protocol railBridges.ts: where a road, a river or a track passes under the line): a
// concrete deck for each track, or one for two close together, with the ballast in a trough between its edge beams,
// steel railings, and an abutment at each end, its face along what passes under. Drawn whole by the tile or light
// cell its middle is in, from the tracks' own lines, so the rails lie on it as they lie everywhere. What the real
// ones look like isn't known: plain concrete is a guess, and so are what lies beside a road under one (setts), the boards
// at its corners, and the wall that closes the gap between two decks.
import { DECK_DEEP, RAIL_BRIDGES, deckEnd, railBridgesBy, underLine, type RailBridge } from '@elmhood/protocol';
import { SurfaceBuilder, tint } from '../ground/builder.ts';
import { onTriangles, type Samples } from '../ground/cut.ts';
import { plate, prism, railing, type Station } from '../ground/graded.ts';
import { strip } from '../ground/strip.ts';
import { SURF } from '../ground/surf.ts';
import type { RailData } from './railData.ts';

type XZ = [number, number];
const C = { concrete: tint('#a3a09a'), under: tint('#8a8781'), ballast: tint('#8f8a82'), damp: tint('#7f7e74'), setts: tint('#8b8983'), gravel: tint('#8e8573'), yellow: tint('#f2c417'), blue: tint('#1d4f91') };
/** From a track's middle to its deck's outer face, the edge beam's width, and the widest gap between two tracks on one deck (m). */
const HALF = 3.2, BEAM = 0.35, TOGETHER = 6.5;
/** Under the top of the rail (m): the edge beams' top, the ballast between them, and where one walks, as beside the track on the ground. */
const CURB = 0.05, BALLAST = 0.5, WALK = 0.25;
const RAILING = 1.1;
/** So far up the abutments are darker, from the wet and the moss (m over the ground). */
const DAMP = 0.45;
/** Half the road under a bridge with what lies beside its asphalt (m): from there to the abutment lie setts, LAID over the ground. */
const ROAD = 3.45, LAID = 0.045;
/** The striped board on an abutment's corner, towards whoever comes along the road: how wide, from how high over the ground to how high (m), and its stripes. */
const BOARD = { w: 0.28, from: 0.55, to: 1.75, stripes: 6 };

/** A deck: `at(d, u)` the place d m from the middle of what passes under, square to it, and u m to the side of the
 *  deck's middle; its half width; how far out it goes; and the top of the rail at a place. */
export type Deck = { b: RailBridge; o: XZ; half: number; end: number; tracks: number; at(d: number, u: number): XZ; top(p: XZ): number };

/** The decks of bridge `b` on the tracks of `data`. */
export function decksOf(b: RailBridge, data: RailData): Deck[] {
    // where each track crosses what passes under, its way there and its height
    const on: { p: XZ; t: XZ; r: XZ; y: number; slope: number }[] = [];
    for (const e of data.edges) if (b.ways.includes(e.way)) for (let i = 0; i + 1 < e.pts.length; i++) for (let k = 0; k + 1 < b.line.length; k++) {
        const a = e.pts[i]!, c = e.pts[i + 1]!, p = b.line[k]!, q = b.line[k + 1]!;
        const ex = c[0] - a[0], ez = c[2] - a[2], fx = q[0] - p[0], fz = q[1] - p[1], den = ex * fz - ez * fx;
        if (Math.abs(den) < 1e-9) continue;
        const u = ((p[0] - a[0]) * fz - (p[1] - a[2]) * fx) / den, v = ((p[0] - a[0]) * ez - (p[1] - a[2]) * ex) / den;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        // (its way and its slope over the whole piece of track: the points' centimetres are too coarse for less)
        const s = e.pts[0]!, z = e.pts[e.pts.length - 1]!, L = Math.hypot(z[0] - s[0], z[2] - s[2]), f = Math.hypot(fx, fz);
        let t: XZ = [(z[0] - s[0]) / L, (z[2] - s[2]) / L], slope = (z[1] - s[1]) / L;
        if (on.length && t[0] * on[0]!.t[0] + t[1] * on[0]!.t[1] < 0) { t = [-t[0], -t[1]]; slope = -slope; }
        on.push({ p: [a[0] + ex * u, a[2] + ez * u], t, r: [fx / f, fz / f], y: a[1] + (c[1] - a[1]) * u, slope });
    }
    if (!on.length) return [];
    const side = (k: { p: XZ }) => -(k.p[0] - on[0]!.p[0]) * on[0]!.t[1] + (k.p[1] - on[0]!.p[1]) * on[0]!.t[0];
    on.sort((p, q) => side(p) - side(q));
    const groups: (typeof on)[] = [];
    for (const k of on) { const g = groups[groups.length - 1]; if (g && side(k) - side(g[g.length - 1]!) < TOGETHER) g.push(k); else groups.push([k]); }
    return groups.map((g) => {
        const first = g[0]!, last = g[g.length - 1]!, o: XZ = [(first.p[0] + last.p[0]) / 2, (first.p[1] + last.p[1]) / 2];
        const mean = (f: (k: typeof first) => number) => g.reduce((s, k) => s + f(k), 0) / g.length;
        const t: XZ = [mean((k) => k.t[0]), mean((k) => k.t[1])], n: XZ = [-t[1], t[0]], r = first.r, y = mean((k) => k.y), slope = mean((k) => k.slope);
        let m: XZ = [-r[1], r[0]];
        if (m[0] * t[0] + m[1] * t[1] < 0) m = [-m[0], -m[1]];
        const mt = m[0] * t[0] + m[1] * t[1], mn = m[0] * n[0] + m[1] * n[1];
        const across = Math.abs((last.p[0] - first.p[0]) * n[0] + (last.p[1] - first.p[1]) * n[1]);
        return {
            b, o, half: across / 2 + HALF, end: deckEnd(b, o[0], o[1], y), tracks: g.length,
            at: (d, u): XZ => { const s = (d - u * mn) / mt; return [o[0] + t[0] * s + n[0] * u, o[1] + t[1] * s + n[1] * u]; },
            top: (p) => y + slope * ((p[0] - o[0]) * t[0] + (p[1] - o[1]) * t[1]),
        };
    });
}

/** The ground a track's ballast lies on at (x, z): on one of these decks its trough, elsewhere the `ground` drawn. */
export function trackFloor(x: number, z: number, top: number, ground: number): number {
    return railBridgesBy(x, z).some((b) => underLine(b, x, z).d < deckEnd(b, x, z, top)) ? Math.max(ground, top - BALLAST) : ground;
}

/** Does the track whose rail's top is at `top` lie on a deck at (x, z), or beside one over what passes under? */
export const overBridge = (x: number, z: number, top: number): boolean => trackFloor(x, z, top, -Infinity) > -Infinity;

/** Draws the decks whose middle `here` holds, and what lies under them on the ground `g`: all of a bridge's with its first deck. */
export function buildRailBridges(b: SurfaceBuilder, data: RailData, here: (x: number, z: number) => boolean, g?: Samples) {
    for (const br of RAIL_BRIDGES) {
        const decks = decksOf(br, data);
        for (const [i, d] of decks.entries()) if (here(...d.o)) { deck(b, d, !i, i === decks.length - 1); if (decks[i + 1]) gap(b, d, decks[i + 1]!); }
        if (g && decks[0] && here(...decks[0].o)) under(b, decks, g);
    }
}

/** Between two decks side by side: their abutments go on as one wall, with the ballast over it, or the bank there would be as steep as they are. */
function gap(b: SurfaceBuilder, d: Deck, e: Deck) {
    const foot = Math.min(...[d, e].map((k) => underLine(d.b, ...k.o).h)) - 1.5, top = (p: XZ) => Math.min(d.top(p), e.top(p));
    for (const s of [-1, 1]) {
        const ring: XZ[] = [d.at(s * (d.b.open + 0.02), d.half - 0.08), d.at(s * d.end, d.half - 0.08), e.at(s * e.end, 0.08 - e.half), e.at(s * (e.b.open + 0.02), 0.08 - e.half)];
        const high = (p: XZ) => top(p) - CURB - 0.12;
        face(b, [ring[0]!, ring[3]!], d.o, foot, high(ring[0]!), C.concrete, SURF.granite, 0, true);
        if (d.b.under !== 'river') face(b, [ring[0]!, ring[3]!], d.o, foot + 0.9, foot + 1.5 + DAMP, C.damp, SURF.granite, 0.004);
        plate(b, ring, high, 1, C.ballast, SURF.ballast, true, 1);
    }
}

/** What lies on the ground under a bridge's decks: setts between a road and the abutments, a forest track's gravel. */
function under(b: SurfaceBuilder, decks: Deck[], g: Samples) {
    const d = decks[0]!, e = decks[decks.length - 1]!, br = d.b;
    const lay = (q: XZ[], c: typeof C.setts, type: number) => onTriangles(g, q.map(([x, z]) => [x, 0, z]), (p, gx, gz) => {
        const l = Math.hypot(gx, 1, gz), v = p.map(([x, y, z]) => b.v(x!, y! + LAID, z!, -gx / l, 1 / l, -gz / l, c, x!, z!, type, 1));
        for (let i = 1; i + 1 < v.length; i++) b.triUp(v[0]!, v[i]!, v[i + 1]!);
    });
    if (br.under === 'road') for (const s of [-1, 1]) lay([d.at(s * ROAD, -d.half), d.at(s * br.open, -d.half), e.at(s * br.open, e.half), e.at(s * ROAD, e.half)], C.setts, SURF.setts);
    if (br.under === 'track') for (const q of strip(br.line.map(([x, z]): XZ => [x, z]), 2.8)) lay(q.map((v): XZ => [v.x, v.z]), C.gravel, SURF.gravel);
}

/** An upright piece on the wall from `p` to `q`, `out` m in front of it, towards `to`, from height `y0` to `y1`. */
function face(b: SurfaceBuilder, [p, q]: [XZ, XZ], to: XZ, y0: number, y1: number, c: typeof C.damp, type: number, out: number, solid = false) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
    if (nx * (to[0] - p[0]) + nz * (to[1] - p[1]) < 0) { nx = -nx; nz = -nz; }
    const v = ([x, z]: XZ, y: number, u: number) => b.v(x + nx * out, y, z + nz * out, nx, 0, nz, c, u, y, type, 0.6);
    b.quadFacing(v(p, y0, 0), v(q, y0, L), v(q, y1, L), v(p, y1, 0), nx, nz, solid);
}

/** The board from `p` (the opening's side) to `q` on an abutment whose foot is at `land`: yellow and blue stripes that fall towards the road. */
function board(b: SurfaceBuilder, p: XZ, q: XZ, to: XZ, land: number) {
    const { from, to: up, stripes } = BOARD, h = (up - from) / stripes;
    face(b, [p, q], to, land + from, land + up, C.yellow, SURF.plain, 0.02);
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
    if (nx * (to[0] - p[0]) + nz * (to[1] - p[1]) < 0) { nx = -nx; nz = -nz; }
    const v = ([x, z]: XZ, y: number) => b.v(x + nx * 0.028, land + from + y, z + nz * 0.028, nx, 0, nz, C.blue, 0, y, SURF.plain, 0.6);
    for (let i = 0; i < stripes; i += 2) b.quadFacing(v(p, i * h), v(q, (i + 1) * h), v(q, (i + 2) * h), v(p, (i + 1) * h), nx, nz);
}

/** `first`, `last`: it is the outermost on that side, with nothing beside it. */
function deck(b: SurfaceBuilder, d: Deck, first: boolean, last: boolean) {
    const { at, top, half, end, b: br } = d, inner = half - BEAM;
    const ring = (d0: number, d1: number, u0: number, u1: number): XZ[] => [at(d0, u0), at(d1, u0), at(d1, u1), at(d0, u1)];
    const under = (down: number) => (p: XZ) => top(p) - down;
    plate(b, ring(-end, end, -inner, inner), under(BALLAST), 1, C.ballast, SURF.ballast, false, 1);
    // (what one walks on is level with the ballast's top, as the ground is beside the tracks elsewhere)
    const walk = ring(-end, end, -inner, inner).map((p) => b.v(p[0], top(p) - WALK, p[1], 0, 1, 0, C.ballast, 0, 0, SURF.ballast, 1));
    b.solid.push(walk[0]!, walk[2]!, walk[1]!, walk[0]!, walk[3]!, walk[2]!);
    plate(b, ring(-br.open, br.open, -inner, inner), under(DECK_DEEP), -1, C.under, SURF.granite, true);
    for (const s of [-1, 1]) {
        prism(b, ring(-end, end, s * inner, s * half), under(DECK_DEEP), under(CURB), C.concrete, SURF.granite, true, true);
        // its foot under the ground's lowest there
        const foot = underLine(br, ...d.o).h - 1.5;
        prism(b, ring(s * br.open, s * end, -half + 0.06, half - 0.06), () => foot, under(BALLAST + 0.1), C.concrete, SURF.granite, true);
        if (br.under === 'river') continue;
        // the damp along its foot, and on a road the striped boards at its corners
        const land = foot + 1.5;
        for (const k of [first ? -1 : 0, last ? 1 : 0]) if (k) {
            const u = k * (half - 0.06);
            face(b, [at(s * br.open, u), at(s * end, u)], at(0, k * (half + 5)), land - 0.6, land + DAMP, C.damp, SURF.granite, 0.004);
            if (br.under === 'road') board(b, at(s * (br.open + 0.03), u), at(s * (br.open + 0.03 + BOARD.w), u), at(0, k * (half + 5)), land);
        }
        face(b, [at(s * br.open, -half + 0.06), at(s * br.open, half - 0.06)], at(0, 0), land - 0.6, land + DAMP, C.damp, SURF.granite, 0.004);
        const a = at(-end, s * (half - BEAM / 2)), c = at(end, s * (half - BEAM / 2)), L = Math.hypot(c[0] - a[0], c[1] - a[1]), t: XZ = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
        const st = [a, c].map((p, k): Station => ({ p, t, n: [-t[1], t[0]], h: top(p), g: 0, s: k * L }));
        railing(b, st, 0, (q) => q.h - CURB, RAILING);
    }
}
