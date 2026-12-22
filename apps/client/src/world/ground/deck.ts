// A bridge measured on the spot (protocol bridge.ts): one deck carrying both carriageways, the kerbed
// strip between them and a pavement along each edge, between two abutments on rows of round columns:
// between its two joints on beams, beyond them a thick plain slab. Along the edges a pale steel railing with a guard rail on the road's side. The roads that
// run on it (pieces with h) aren't drawn by graded.ts, only followed by the cars.
import { MAIN_ROAD, PAVEMENT } from './asphalt.ts';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { BRIDGES, axisAt, bridgeHeight, type Bridge } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { SURF } from './surf.ts';
import { box, column, sweep, type Station } from './graded.ts';

type Grid = GenTile['terrain'][0];

const C = {
    asphalt: tint(MAIN_ROAD), walk: tint(PAVEMENT), median: tint('#57575a'), kerb: tint('#9a9085'), concrete: tint('#a3a09a'), dark: tint('#8a8781'),
    steel: tint('#a19d93'), rail: tint('#aeaba2'), joint: tint('#3c3d40'), plate: tint('#77797c'), paint: tint('#ecebe4'),
};
const STEP = 3;          // m between cross-sections
const OVER = 0.015;      // over the roads' own height: where the ramp's asphalt runs in under its ends
const KERB = 0.13;
// below the road: the edges' lower side, the underside between the beams, of the beams, and of the plain slab
const EDGE = 0.45, SLAB = 0.8, BEAM = 1.75, THICK = 1.2;
const WING = 1.25;       // how far the edges reach out past the beams
const EASE = 15;         // how far from its ends the kerbs begin to ease out to the ramps'
const RAIL = 1.1;        // railing over the pavement

/** Cross-sections every STEP from `from` up to `to` (x on the axis), west to east. */
function stations(b: Bridge, g: Grid, from: number, to: number): Station[] {
    const out: Station[] = [];
    for (let x = from; x <= to + 1e-6; x += STEP) {
        const { p } = axisAt(b, x);
        // straight on from the one before at a bend of the axis
        const a = axisAt(b, x - 1.5).t, c = axisAt(b, x + 1.5).t, tx = a[0] + c[0], tz = a[1] + c[1], l = Math.hypot(tx, tz);
        out.push({ p, t: [tx / l, tz / l], n: [-tz / l, tx / l], h: bridgeHeight(b, x) + OVER, g: sampleGrid(g, p[0], p[1]), s: x - b.west });
    }
    return out;
}

export function buildDecks(t: GenTile, b: SurfaceBuilder, marks: SurfaceBuilder) {
    for (const br of BRIDGES) {
        const from = Math.max(br.west, t.bounds.minX), to = Math.min(br.east, t.bounds.maxX);
        const z = [from, to].map((x) => axisAt(br, x).p[1]);
        if (to <= from || z[0] < t.bounds.minZ || z[0] > t.bounds.maxZ || z[1] < t.bounds.minZ || z[1] > t.bounds.maxZ) continue;
        deck(br, t.terrain[0], stations(br, t.terrain[0], from, to), b, marks);
    }
}

function deck(br: Bridge, g: Grid, st: Station[], b: SurfaceBuilder, marks: SurfaceBuilder) {
    const a = br.across, kw = 0.16;
    // the kerbs meet the ramps'
    const ease = (s: Station, side: 0 | 1) => {
        const e = Math.max(0, 1 - (s.p[0] - br.west) / EASE), w = Math.max(0, 1 - (br.east - s.p[0]) / EASE);
        return br.ramps.west[side] * e * e * (3 - 2 * e) + br.ramps.east[side] * w * w * (3 - 2 * w);
    };
    const out = (u: number, s: Station) => (u >= a.southKerb && u <= a.southKerb + kw ? u + ease(s, 1) : u <= a.northKerb && u >= a.northKerb - kw ? u - ease(s, 0) : u);
    const at = (u: number, y: number) => ({ o: (s: Station) => out(u, s), y: (s: Station) => s.h + y });
    type P = [u: number, y: number];
    const run = (pts: P[], col: typeof C.asphalt, type: number, solid = true, rough = 0.9, of = st) => sweep(b, g, of, pts.map(([u, y]) => at(u, y)), col, type, solid, rough);
    // the top, north to south
    run([[a.north, -EDGE], [a.north, KERB + 0.1], [a.northWalk, KERB + 0.1], [a.northWalk, KERB]], C.concrete, SURF.granite);
    run([[a.northWalk, KERB], [a.northKerb - kw, KERB]], C.walk, SURF.asphalt);
    run([[a.northKerb - kw, KERB], [a.northKerb, KERB], [a.northKerb, 0]], C.kerb, SURF.granite);
    run([[a.northKerb, 0], [-a.median, 0]], C.asphalt, SURF.asphalt, true, 0.92);
    run([[-a.median, 0], [-a.median, KERB], [kw - a.median, KERB]], C.kerb, SURF.granite);
    run([[kw - a.median, KERB], [a.median - kw, KERB]], C.median, SURF.asphalt);
    run([[a.median - kw, KERB], [a.median, KERB], [a.median, 0]], C.kerb, SURF.granite);
    run([[a.median, 0], [a.southKerb, 0]], C.asphalt, SURF.asphalt, true, 0.92);
    run([[a.southKerb, 0], [a.southKerb, KERB], [a.southKerb + kw, KERB]], C.kerb, SURF.granite);
    run([[a.southKerb + kw, KERB], [a.southWalk, KERB]], C.walk, SURF.asphalt);
    run([[a.southWalk, KERB], [a.southWalk, KERB + 0.1], [a.south, KERB + 0.1], [a.south, -EDGE]], C.concrete, SURF.granite);
    // below, south to north: the edges' undersides, and four beams or one thick slab
    const under = (mid: P[], of: Station[]) => {
        run([[a.south, -EDGE], [a.south - 0.4, -EDGE], [a.south - WING, -EDGE - 0.15], ...mid.slice(0, 2)], C.concrete, SURF.granite, true, 0.9, of);
        run(mid.slice(1, -1), C.dark, SURF.granite, true, 0.9, of);
        run([...mid.slice(-2), [a.north + WING, -EDGE - 0.15], [a.north + 0.4, -EDGE], [a.north, -EDGE]], C.concrete, SURF.granite, true, 0.9, of);
    };
    const row = [...br.columns].reverse(), S = a.south - WING, N = a.north + WING;
    const beams = row.flatMap((u, i): P[] => {
        const u1 = i === 0 ? S : u + 0.4, u0 = i === row.length - 1 ? N : u - 0.4;
        return [[u1, -SLAB], [u1, -BEAM], [u0, -BEAM], [u0, -SLAB]];
    });
    const [j1, j0] = br.joints, part = (x0: number, x1: number) => st.filter((s) => s.p[0] >= x0 - 0.01 && s.p[0] <= x1 + 0.01);
    for (const [of, mid] of [[part(-Infinity, j0), null], [part(j0, j1), beams.slice(1, -1)], [part(j1, Infinity), null]] as const) {
        if (of.length > 1) under(mid ?? [[S, -THICK + 0.1], [S - 0.1, -THICK], [N + 0.1, -THICK], [N, -THICK + 0.1]], of);
    }
    const onSlab = (x: number) => x < j0 || x > j1;

    lines(br, st, marks);
    for (const [u, side] of [[a.northWalk, 1], [a.southWalk, -1]] as const) railing(b, g, st, u - side * 0.12, side);

    const here = (x: number) => x >= st[0].p[0] && x < st[st.length - 1].p[0];
    const near = (x: number) => st.reduce((p, q) => (Math.abs(q.p[0] - x) < Math.abs(p.p[0] - x) ? q : p));
    const place = (x: number): Station => {
        const { p, t } = axisAt(br, x);
        return { ...near(x), p, t, n: [-t[1], t[0]], h: bridgeHeight(br, x) + OVER, g: sampleGrid(g, p[0], p[1]) };
    };
    const beside = (s: Station, u: number, along = 0): XZ => [s.p[0] + s.n[0] * u + s.t[0] * along, s.p[1] + s.n[1] * u + s.t[1] * along];

    // rows of columns, straight up into the slab, or into the beams, tied by a wall across between them
    for (const x of br.bents.filter(here)) {
        const s = place(x), slab = onSlab(x), c = br.columns;
        for (const u of c) {
            const p = beside(s, u);
            column(b, p, 0.5, sampleGrid(g, p[0], p[1]) - 0.4, s.h - SLAB, C.concrete);
        }
        if (!slab) box(b, beside(s, (c[0] + c[c.length - 1]) / 2), s.t, s.n, 0.8, c[c.length - 1] - c[0], s.h - BEAM + 0.1, s.h - SLAB, C.dark, SURF.granite, true, true);
        // the rain goes down a pipe by one of the middle columns
        if (slab) {
            const p = beside(s, c[1], 0.58), q = beside(s, c[1], 3), y = s.h - THICK - 1.3, w = 0.1;
            box(b, p, s.t, s.n, w, w, sampleGrid(g, p[0], p[1]) - 0.1, y + 0.05, C.steel, SURF.plain, false);
            pipe(b, [p[0], y, p[1]], [q[0], place(x + 3).h - THICK + 0.1, q[1]], s.n, w / 2);
        }
    }
    // the joints where the beams end: a step in the edges, seen from below
    for (const x of br.joints.filter(here)) {
        const s = place(x), out = x === j0 ? 1 : -1;
        for (const u of [N, S]) box(b, beside(s, u, out * 0.35), s.t, s.n, 0.7, 0.9, s.h - BEAM + 0.3, s.h - EDGE, C.concrete, SURF.granite, false, true);
        strip(b, s, a.northKerb, -a.median, 0.004, 0.18, C.joint);
        strip(b, s, a.median, a.southKerb, 0.004, 0.18, C.joint);
        for (const [u0, u1] of [[a.northWalk, a.northKerb], [-a.median, a.median], [a.southKerb, a.southWalk]]) strip(b, s, u0, u1, KERB + 0.008, 0.55, C.plate);
    }
    // round lamps under it, over the parked cars
    for (let x = Math.ceil(st[0].p[0] / 12) * 12; x < st[st.length - 1].p[0]; x += 12) for (const u of [-5.5, -0.2, 5]) {
        const s = place(x), soffit = s.h - (onSlab(x) ? THICK : SLAB);
        column(b, beside(s, u), 0.2, soffit - 0.1, soffit, C.joint, true);
    }
    // the abutments: a wall under each end, and wing walls that hold the ramp
    for (const [k, x] of br.abutments.entries()) if (here(x)) {
        const s = place(x), out = k === 0 ? 1 : -1, foot = s.h - 9;
        box(b, beside(s, (a.north + a.south) / 2), s.t, s.n, 1.2, a.south - a.north - 0.1, foot, s.h - SLAB, C.concrete, SURF.granite, true);
        for (const u of [a.north + 0.25, a.south - 0.25]) box(b, beside(s, u, out * 5), s.t, s.n, 10, 0.5, foot, s.h - 0.3, C.concrete, SURF.granite, true);
        // the joint above it
        strip(b, s, a.northKerb, -a.median, 0.004, 0.18, C.joint);
        strip(b, s, a.median, a.southKerb, 0.004, 0.18, C.joint);
        for (const [u0, u1] of [[a.northWalk, a.northKerb], [-a.median, a.median], [a.southKerb, a.southWalk]]) strip(b, s, u0, u1, KERB + 0.008, 0.55, C.plate);
    }
    // corbels under the lamps
    for (const [list, u] of [[br.lamps.north, a.north], [br.lamps.south, a.south]] as const) for (const x of list.filter(here)) {
        const s = place(x);
        box(b, beside(s, u + Math.sign(u) * 0.2), s.t, s.n, 0.6, 0.5, s.h - 0.6, s.h + KERB, C.concrete, SURF.granite, true, true);
    }
}

/** A square pipe from p to q, `n` level and across it. */
function pipe(b: SurfaceBuilder, p: [number, number, number], q: [number, number, number], n: XZ, r: number) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]), m = [(-d[1] * n[1]) / l, (d[0] * n[1] - d[2] * n[0]) / l, (d[1] * n[0]) / l];
    const ring = (e: number[]) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, k]) => b.v(e[0] + (n[0] * i + m[0] * k) * r, e[1] + m[1] * k * r, e[2] + (n[1] * i + m[2] * k) * r, n[0] * i + m[0] * k, m[1] * k, n[1] * i + m[2] * k, C.steel, i, k, SURF.plain, 0.5));
    const lo = ring(p), hi = ring(q);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; b.tri(lo[k], lo[j], hi[j], false); b.tri(lo[k], hi[j], hi[k], false); }
}

/** A flat strip across the deck, `wide` along it. */
function strip(b: SurfaceBuilder, s: Station, u0: number, u1: number, y: number, wide: number, col: typeof C.asphalt) {
    const v = ([[u0, -1], [u1, -1], [u1, 1], [u0, 1]] as const).map(([u, k]) => b.v(s.p[0] + s.n[0] * u + s.t[0] * k * wide / 2, s.h + y, s.p[1] + s.n[1] * u + s.t[1] * k * wide / 2, 0, 1, 0, col, u, k, SURF.plain, 0.6));
    b.triUp(v[0], v[1], v[2]); b.triUp(v[0], v[2], v[3]);
}

/** A dash every `every` metres along the deck. */
function lines(br: Bridge, st: Station[], mb: SurfaceBuilder) {
    const a = br.across, lane = (a.median + a.southKerb) / 2;
    const dash = (u: number, long: number, every: number, w: number) => {
        for (let x = Math.ceil(st[0].p[0] / every) * every; x + long <= st[st.length - 1].p[0]; x += every) {
            const ends = [x, x + long].map((v) => ({ ...axisAt(br, v), y: bridgeHeight(br, v) + OVER + 0.006 }));
            const v = ([[0, -1], [0, 1], [1, 1], [1, -1]] as const).map(([k, d]) => {
                const { p, t, y } = ends[k], o = u + d * w / 2;
                return mb.v(p[0] - t[1] * o, y, p[1] + t[0] * o, 0, 1, 0, C.paint, p[0], p[1] + o, SURF.paint, 0.7);
            });
            mb.triUp(v[0], v[1], v[2]); mb.triUp(v[0], v[2], v[3]);
        }
    };
    for (const u of [-lane, lane]) dash(u, 3, 6, 0.12);
    for (const u of [-a.southKerb + 0.22, -a.median - 0.22, a.median + 0.22, a.southKerb - 0.22]) dash(u, 1, 3, 0.15);
}

/** Posts, a handrail, upright bars between two rails, and a guard rail on the road's side (`side`: which way the road is). */
function railing(b: SurfaceBuilder, g: Grid, st: Station[], u: number, side: 1 | -1) {
    const bar = (u0: number, u1: number, y0: number, y1: number, col = C.steel) => {
        const at = (o: number, y: number) => ({ o: () => o, y: (s: Station) => s.h + KERB + y });
        sweep(b, g, st, [at(u0, y0), at(u0, y1), at(u1, y1), at(u1, y0), at(u0, y0)], col, SURF.plain, false, 0.5);
    };
    bar(u - 0.06, u + 0.06, RAIL - 0.06, RAIL, C.rail);
    bar(u - 0.025, u + 0.025, 0.86, 0.91);
    bar(u - 0.025, u + 0.025, 0.14, 0.19);
    // the guard rail: pressed steel, in front of the posts
    bar(Math.min(u + side * 0.07, u + side * 0.16), Math.max(u + side * 0.07, u + side * 0.16), 0.36, 0.5, C.rail);
    const spots = (every: number, put: (p: XZ, s: Station, y: number) => void) => {
        for (let i = 0; i + 1 < st.length; i++) for (let k = 0; k < Math.round(STEP / every); k++) {
            const s = st[i], q = st[i + 1], f = k * every / STEP;
            put([s.p[0] + (q.p[0] - s.p[0]) * f + s.n[0] * u, s.p[1] + (q.p[1] - s.p[1]) * f + s.n[1] * u], s, s.h + (q.h - s.h) * f + KERB);
        }
    };
    spots(1.5, (p, s, y) => box(b, p, s.t, s.n, 0.07, 0.11, y, y + RAIL - 0.04, C.steel, SURF.plain, false));
    spots(0.1875, (p, s, y) => {
        // a flat bar, seen from both sides
        const w = 0.016;
        for (const d of [1, -1]) {
            const v = ([[-w, 0.18], [w, 0.18], [w, 0.87], [-w, 0.87]] as const).map(([o, h]) => b.v(p[0] + s.t[0] * o, y + h, p[1] + s.t[1] * o, s.n[0] * d, 0, s.n[1] * d, C.steel, o, h, SURF.plain, 0.5));
            b.quadFacing(v[0], v[1], v[2], v[3], s.n[0] * d, s.n[1] * d);
        }
    });
    // nobody climbs through it
    const wall = st.map((s) => [0, RAIL].map((y) => b.v(s.p[0] + s.n[0] * u, s.h + KERB + y, s.p[1] + s.n[1] * u, s.n[0], 0, s.n[1], C.steel, 0, 0, SURF.plain, 0.5)));
    for (let i = 0; i + 1 < wall.length; i++) b.solid.push(wall[i][0], wall[i + 1][0], wall[i + 1][1], wall[i][0], wall[i + 1][1], wall[i][1]);
}
