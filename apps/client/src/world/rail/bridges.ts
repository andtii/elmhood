// The railway's own bridges (protocol railBridges.ts: where a road, a river or a track passes under the line): a
// concrete deck for each track, or one for two close together, with the ballast in a trough between its edge beams,
// steel railings, and an abutment at each end, its face along what passes under. Drawn whole by the tile or light
// cell its middle is in, from the tracks' own lines, so the rails lie on it as they lie everywhere. What the real
// ones look like isn't known: plain concrete is a guess.
import { DECK_DEEP, RAIL_BRIDGES, deckEnd, railBridgesBy, underLine, type RailBridge } from '@elmhood/protocol';
import { SurfaceBuilder, tint } from '../ground/builder.ts';
import { plate, prism, railing, type Station } from '../ground/graded.ts';
import { SURF } from '../ground/surf.ts';
import type { RailData } from './railData.ts';

type XZ = [number, number];
const C = { concrete: tint('#a3a09a'), under: tint('#8a8781'), ballast: tint('#8f8a82') };
/** From a track's middle to its deck's outer face, the edge beam's width, and the widest gap between two tracks on one deck (m). */
const HALF = 3.2, BEAM = 0.35, TOGETHER = 6.5;
/** Under the top of the rail (m): the edge beams' top, the ballast between them, and where one walks, as beside the track on the ground. */
const CURB = 0.05, BALLAST = 0.5, WALK = 0.25;
const RAILING = 1.1;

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

/** Draws the decks whose middle `here` holds. */
export function buildRailBridges(b: SurfaceBuilder, data: RailData, here: (x: number, z: number) => boolean) {
    for (const br of RAIL_BRIDGES) for (const d of decksOf(br, data)) if (here(...d.o)) deck(b, d);
}

function deck(b: SurfaceBuilder, d: Deck) {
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
        const a = at(-end, s * (half - BEAM / 2)), c = at(end, s * (half - BEAM / 2)), L = Math.hypot(c[0] - a[0], c[1] - a[1]), t: XZ = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
        const st = [a, c].map((p, k): Station => ({ p, t, n: [-t[1], t[0]], h: top(p), g: 0, s: k * L }));
        railing(b, st, 0, (q) => q.h - CURB, RAILING);
    }
}
