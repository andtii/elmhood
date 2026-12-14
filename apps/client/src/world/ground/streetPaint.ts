// What town/tiles/<id>/streets.gen.json (tools/pipeline/src/streets.ts) says is painted on a
// tile's streets: give-way triangles and stop lines, parking bays, cycle and pedestrian symbols,
// BUSS at bus stops, cycle lane lines. All flat quads in the tile's one markings mesh, so they
// look like, wear like and take snow and wet like the centre lines.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import type { SurfaceBuilder, Tint } from './builder.ts';
import type { Field } from './field.ts';
import type { Sign } from '../props/signs.ts';
import type { Thing } from '../props/streetThings.ts';
import { tint } from './builder.ts';
import { SURF } from './surf.ts';

export type Hold = { k: 'yield' | 'stop'; id: string; p: XZ; a: number; w: number };
export type Sym = { k: 'bike' | 'walk' | 'bus'; p: XZ; a: number };
export type Line = { k: 'line'; pts: XZ[]; w: number; dash: number; gap: number };
export type Bays = { id: string; kind: 'perpendicular' | 'diagonal' | 'parallel'; w: number; l: number; unpainted?: boolean; private?: boolean;
    /** what brings the cars here, and the bays none can stand in (parking/) */
    use?: 'home' | 'shop' | 'work' | 'station' | 'mixed'; no?: number[]; at: [number, number, number][] };

export type StreetData = { signs: Sign[]; things: Thing[]; id: string; paint: (Hold | Sym | Line)[]; bays: Bays[]; dips: XZ[];
    /** asphalt between a parking strip and its street */
    aprons: { id: string; ring: XZ[] }[];
    /** paving before a town's shops (pipeline shop-fronts.ts): drawn as frontage strips, `walk` at a footway's level */
    fronts?: { id: string; ring: XZ[]; level?: 'walk' }[];
};

type Grid = GenTile['terrain'][0];
const LIFT = 0.064; // as the lines in roads.ts: 4 mm above the carriageway
const WHITE = tint('#ecebe4'), WORN = tint('#d8d7cf');

// the symbols as strokes: [right, ahead] in metres from the symbol's middle, as a rider sees them
type Strokes = [number, number][][];
const circle = (x: number, y: number, rx: number, ry: number, n = 10): [number, number][] =>
    Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry]);
const LETTER: Record<string, Strokes> = {
    B: [[[0, 0], [0, 1], [0.7, 1], [1, 0.85], [1, 0.62], [0.7, 0.5], [0, 0.5]], [[0.7, 0.5], [1, 0.38], [1, 0.15], [0.7, 0], [0, 0]]],
    U: [[[0, 1], [0, 0.15], [0.25, 0], [0.75, 0], [1, 0.15], [1, 1]]],
    S: [[[1, 0.85], [0.75, 1], [0.25, 1], [0, 0.85], [0, 0.65], [0.25, 0.53], [0.75, 0.47], [1, 0.35], [1, 0.15], [0.75, 0], [0.25, 0], [0, 0.15]]],
};
const word = (s: string, w: number, h: number, gap: number): Strokes => {
    const total = s.length * w + (s.length - 1) * gap;
    return [...s].flatMap((c, i) => LETTER[c].map((st) => st.map(([x, y]): [number, number] => [-total / 2 + i * (w + gap) + x * w, (y - 0.5) * h])));
};
const SYMBOL: Record<Sym['k'], { s: Strokes; hw: number }> = {
    bus: { s: word('BUSS', 0.36, 1.6, 0.2), hw: 0.06 },
    bike: {
        hw: 0.035,
        s: [circle(-0.32, -0.35, 0.22, 0.33), circle(0.32, -0.35, 0.22, 0.33),
            [[-0.32, -0.35], [-0.12, 0.2], [0.2, 0.2], [0.02, -0.33], [-0.32, -0.35]], [[-0.12, 0.2], [0.02, -0.33]],
            [[0.32, -0.35], [0.17, 0.38], [0.32, 0.44]], [[-0.24, 0.32], [-0.04, 0.32]], [[-0.12, 0.2], [-0.14, 0.32]]],
    },
    walk: {
        hw: 0.045,
        s: [circle(0, 0.62, 0.09, 0.13, 8), [[0, 0.42], [0, -0.1]], [[-0.17, -0.7], [0, -0.1], [0.17, -0.7]], [[-0.2, -0.02], [0, 0.4], [0.2, -0.02]]],
    },
};

export function paintStreets(t: GenTile, d: StreetData, b: SurfaceBuilder, fc: Field) {
    const g = t.terrain[0];
    // bridges and ramps carry their own heights (graded.ts): nothing here lies on them
    const graded = (t.roads as (GenTile['roads'][0] & { h?: number[] })[]).filter((r) => r.h);
    const onBridge = (p: XZ) => graded.some((r) => r.pts.some((q, i) => i > 0 && segDist(p, r.pts[i - 1], q) < r.width / 2 + 0.5));
    for (const p of d.paint) {
        if (p.k === 'line') {
            if (!onBridge(p.pts[0])) dashed(b, g, p);
        } else if (!onBridge(p.p)) {
            if (p.k === 'yield') triangles(b, g, p);
            else if (p.k === 'stop') bar(b, g, at(p, -p.w / 2, 0), at(p, p.w / 2, 0), 0.25, WHITE);
            else for (const st of SYMBOL[p.k].s) for (let i = 0; i + 1 < st.length; i++) bar(b, g, at(p, ...st[i]), at(p, ...st[i + 1]), SYMBOL[p.k].hw, WORN);
        }
    }
    for (const r of d.bays) if (!r.unpainted) bayLines(b, g, r, fc);
}

/** The point `right` and `ahead` of p, facing the way it faces (a: yaw, atan2(dx, dz)). */
function at(p: { p: XZ; a: number }, right: number, ahead: number): XZ {
    const s = Math.sin(p.a), c = Math.cos(p.a);
    return [p.p[0] - c * right + s * ahead, p.p[1] + s * right + c * ahead];
}

/** A row of triangles across the lane, pointing at who has to give way. */
function triangles(b: SurfaceBuilder, g: Grid, h: Hold) {
    const n = Math.max(2, Math.floor((h.w + 0.3) / 0.8)), pitch = h.w / n;
    for (let i = 0; i < n; i++) {
        const u = -h.w / 2 + (i + 0.5) * pitch;
        const q = [at(h, u - 0.25, 0.3), at(h, u + 0.25, 0.3), at(h, u, -0.35)].map((p) => vert(b, g, p, WHITE));
        b.triUp(q[0], q[1], q[2]);
    }
}

/** The lines between the bays (one where two bays meet). */
function bayLines(b: SurfaceBuilder, g: Grid, r: Bays, fc: Field) {
    const across = r.kind === 'parallel' ? r.l / 2 : r.w / 2, half = r.kind === 'parallel' ? r.w / 2 : r.l / 2;
    const done: XZ[] = [];
    for (const [x, z, a] of r.at) {
        const bay = { p: [x, z] as XZ, a };
        for (const s of [-1, 1]) {
            // beside the car, or (parallel bays) in front of and behind it
            const [m, e0, e1] = r.kind === 'parallel' ? [at(bay, 0, s * across), at(bay, -half, s * across), at(bay, half, s * across)]
                : [at(bay, s * across, 0), at(bay, s * across, -half), at(bay, s * across, half)];
            if (done.slice(-4).some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 0.4)) continue;
            done.push(m);
            // only what lies on the asphalt, not along or over its kerb
            const n = 10, on: XZ[] = [];
            for (let i = 0; i <= n; i++) {
                const q: XZ = [e0[0] + ((e1[0] - e0[0]) * i) / n, e0[1] + ((e1[1] - e0[1]) * i) / n];
                if (fc.at(q[0], q[1]) < -0.2) on.push(q);
            }
            if (on.length > 3) bar(b, g, on[0], on[on.length - 1], 0.05, WORN);
        }
    }
}

function dashed(b: SurfaceBuilder, g: Grid, l: Line) {
    let s = 0;
    const period = l.dash + l.gap;
    for (let i = 0; i + 1 < l.pts.length; i++) {
        const p = l.pts[i], q = l.pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const pt = (d: number): XZ => [p[0] + ((q[0] - p[0]) * d) / L, p[1] + ((q[1] - p[1]) * d) / L];
        if (L < 0.05) continue;
        if (!l.dash) { bar(b, g, p, q, l.w / 2, WORN); continue; }
        for (let k = Math.floor(s / period); k * period < s + L; k++) {
            const d0 = Math.max(0, k * period - s), d1 = Math.min(L, k * period + l.dash - s);
            if (d1 - d0 > 0.1) bar(b, g, pt(d0), pt(d1), l.w / 2, WHITE);
        }
        s += L;
    }
}

/** A painted bar from p to q, draped on the ground. */
function bar(b: SurfaceBuilder, g: Grid, p: XZ, q: XZ, hw: number, col: Tint) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-3) return;
    const ox = (-(q[1] - p[1]) / L) * hw, oz = ((q[0] - p[0]) / L) * hw, n = Math.max(1, Math.ceil(L / 2));
    let l0 = -1, r0 = -1;
    for (let i = 0; i <= n; i++) {
        const x = p[0] + ((q[0] - p[0]) * i) / n, z = p[1] + ((q[1] - p[1]) * i) / n;
        const l = vert(b, g, [x - ox, z - oz], col), r = vert(b, g, [x + ox, z + oz], col);
        if (i) { b.triUp(l0, r0, r); b.triUp(l0, r, l); }
        l0 = l; r0 = r;
    }
}

const vert = (b: SurfaceBuilder, g: Grid, p: XZ, c: Tint) => b.v(p[0], sampleGrid(g, p[0], p[1]) + LIFT, p[1], 0, 1, 0, c, p[0], p[1], SURF.paint, 0.7);

function segDist(p: XZ, a: XZ, b: XZ) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz);
}

// ---------------------------------------------------------------- lowered kerbs

/** A place where people cross a street: its middle, the street's direction there and its width. */
export type Dip = { q: XZ; t: XZ; w: number };

/** How far down the kerb is at a point, 0 (full height) to 1 (level with the street). */
export function dipAt(dips: Dip[], x: number, z: number): number {
    let best = 0;
    for (const d of dips) {
        const dx = x - d.q[0], dz = z - d.q[1];
        const u = Math.abs(dx * d.t[0] + dz * d.t[1]), v = Math.abs(dx * d.t[1] - dz * d.t[0]) - d.w / 2;
        if (u > 2.8 || v > 1.9 || v < -1.5) continue;
        best = Math.max(best, (u < 1.7 ? 1 : 1 - (u - 1.7) / 1.1) * (v < 0.4 ? 1 : 1 - (v - 0.4) / 1.5));
    }
    return best;
}
