// Roads off the ground: pieces carrying `h` (absolute road-surface heights from the pipeline's
// grade.ts): bridge decks (parapets, railings, slab underside, piers), embankments on the
// approaches, and underpasses: trench ramps between retaining walls with railings, a concrete
// box passage under the track bed (roof = deck for the tracks), portal headwalls. The terrain is
// cut away along trenches / passages (returned as `cuts` for the terrain shader + collider).
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint, type Tint } from './builder.ts';
import { SURF, type Cut } from './materials.ts';
import { DRIVE, ROAD_LIFT, normal, type Road } from './roads.ts';

type Grid = GenTile['terrain'][0];
export type GradedRoad = Road & { h: number[] };

const C = {
    asphalt: tint('#5b5c5e'), walk: tint('#66676a'), concrete: tint('#a3a09a'), concreteDark: tint('#8a8781'),
    steel: tint('#5d6266'), grass: tint('#62803f'), paint: tint('#ecebe4'), bed: tint('#7c766d'),
};
const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const DECK = 0.9;       // deck slab thickness under the road surface
const PARAPET_W = 0.35;
const PARAPET_H = 0.55;
const RAIL_H = 1.1;
const WALL_T = 0.3;

type Station = { p: XZ; n: XZ; t: XZ; h: number; g: number; s: number };

export function buildGraded(t: GenTile, roads: GradedRoad[], b: SurfaceBuilder, mb: SurfaceBuilder): Cut[] {
    const g = t.terrain[0];
    const cuts: Cut[] = [];
    const railPts = t.rails.map((r) => r.pts);
    const nearRail = (p: XZ, m: number) => railPts.some((pts) => pts.some((_, i) => i + 1 < pts.length && segDist(p, pts[i], pts[i + 1]) < m));
    // tunnel ends shared with another tunnel piece are not portals
    const tunnelEnds = new Map<string, number>();
    const ek = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    for (const r of roads) if (r.tunnel) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) tunnelEnds.set(ek(p), (tunnelEnds.get(ek(p)) ?? 0) + 1);
    const onBorder = (p: XZ) => Math.abs(p[0] - t.bounds.minX) < 0.05 || Math.abs(p[0] - t.bounds.maxX) < 0.05 || Math.abs(p[1] - t.bounds.minZ) < 0.05 || Math.abs(p[1] - t.bounds.maxZ) < 0.05;

    for (const r of roads) {
        const st = stations(g, r.pts, r.h);
        if (st.length < 2) continue;
        const drive = DRIVE.has(r.kind);
        const w = r.width / 2;
        const hwc = w + WALL_T + 0.03;               // terrain cut half width (just inside the wall back)
        const surf = drive ? C.asphalt : C.walk;
        // road surface (always)
        sweep(b, g, st, [{ o: () => -w, y: (s) => s.h }, { o: () => w, y: (s) => s.h }], surf, SURF.asphalt, true, 0.92);
        if (drive) lines(mb, st, r);

        if (r.bridge) {
            for (const side of [-1, 1]) {
                const i = side * w, o = side * (w + PARAPET_W);
                const prof = side < 0
                    ? [{ o: () => o, y: (s: Station) => s.h - DECK }, { o: () => o, y: (s: Station) => s.h + PARAPET_H }, { o: () => i, y: (s: Station) => s.h + PARAPET_H }, { o: () => i, y: (s: Station) => s.h }]
                    : [{ o: () => i, y: (s: Station) => s.h }, { o: () => i, y: (s: Station) => s.h + PARAPET_H }, { o: () => o, y: (s: Station) => s.h + PARAPET_H }, { o: () => o, y: (s: Station) => s.h - DECK }];
                sweep(b, g, st, prof, C.concrete, SURF.granite, true);
                railing(b, st, side * (w + PARAPET_W / 2), (s) => s.h + PARAPET_H, RAIL_H - PARAPET_H);
            }
            // slab underside
            sweep(b, g, st, [{ o: () => w + PARAPET_W, y: (s) => s.h - DECK }, { o: () => -w - PARAPET_W, y: (s) => s.h - DECK }], C.concreteDark, SURF.granite, false);
            // piers where it stands high, never on a track
            let next = 12;
            for (const s of st) {
                if (s.s < next) continue;
                if (s.h - s.g < 2.6 || nearRail(s.p, 2.8)) continue;
                pier(b, s, w + PARAPET_W - 0.4, s.g - 0.3, s.h - DECK);
                next = s.s + 12; // bents about 12 m apart (Street View, Knutsgatan)
            }
            continue;
        }

        // per station: embankment / trench / tunnel
        const state = st.map((s) => (r.tunnel ? 'tunnel' : s.h - (s.g + ROAD_LIFT) > 0.3 ? 'emb' : s.h - (s.g + ROAD_LIFT) < -0.12 ? 'trench' : 'flat'));
        for (const run of runs(state)) {
            const S = st.slice(run.a, run.b + 1);
            if (S.length < 2) continue;
            if (run.k === 'flat') {
                // close the small step between the ribbon and the ground
                sweep(b, g, S, [{ o: () => -w, y: (s) => sampleAt(g, s, -w) - 0.05 }, { o: () => -w, y: (s) => s.h }], surf, SURF.asphalt, false);
                sweep(b, g, S, [{ o: () => w, y: (s) => s.h }, { o: () => w, y: (s) => sampleAt(g, s, w) - 0.05 }], surf, SURF.asphalt, false);
            } else if (run.k === 'emb') {
                // earth slopes 1:1.5 down to the ground, both sides
                for (const side of [-1, 1]) {
                    const top = (s: Station) => side * (w + 0.3), foot = (s: Station) => side * (w + 0.3 + 1.5 * Math.max(0, s.h - s.g));
                    const prof = side < 0
                        ? [{ o: foot, y: (s: Station) => sampleAt(g, s, foot(s)) - 0.05 }, { o: top, y: (s: Station) => s.h - 0.12 }, { o: () => -w, y: (s: Station) => s.h - 0.12 }]
                        : [{ o: () => w, y: (s: Station) => s.h - 0.12 }, { o: top, y: (s: Station) => s.h - 0.12 }, { o: foot, y: (s: Station) => sampleAt(g, s, foot(s)) - 0.05 }];
                    sweep(b, g, S, prof, C.grass, SURF.grass, true, 1, true);
                }
                if (drive && S.some((s) => s.h - s.g > 1.2)) for (const side of [-1, 1]) guardRail(b, S, side * (w + 0.25));
            } else if (run.k === 'trench' || run.k === 'tunnel') {
                const tunnel = run.k === 'tunnel';
                const clear = drive ? 4.7 : 3.0;
                const top = (s: Station) => tunnel ? Math.max(s.g, s.h + clear + 0.6) : Math.max(s.g, s.h) + 0.9;
                for (const side of [-1, 1]) {
                    const wi = side * w, wo = side * (w + WALL_T);
                    const inner = (s: Station) => (tunnel ? s.h + clear : top(s));
                    const prof = side < 0
                        ? [{ o: () => wo, y: (s: Station) => sampleAt(g, s, wo) - 0.4 }, { o: () => wo, y: top }, { o: () => wi, y: top }, { o: () => wi, y: (s: Station) => s.h - 0.05 }]
                        : [{ o: () => wi, y: (s: Station) => s.h - 0.05 }, { o: () => wi, y: top }, { o: () => wo, y: top }, { o: () => wo, y: (s: Station) => sampleAt(g, s, wo) - 0.4 }];
                    if (tunnel) {
                        // inner face only up to the ceiling; the roof closes it
                        sweep(b, g, S, side < 0 ? [{ o: () => wi, y: inner }, { o: () => wi, y: (s) => s.h - 0.05 }] : [{ o: () => wi, y: (s) => s.h - 0.05 }, { o: () => wi, y: inner }], C.concrete, SURF.granite, true);
                    } else {
                        sweep(b, g, S, prof, C.concrete, SURF.granite, true);
                        railing(b, S, side * (w + WALL_T / 2), top, RAIL_H - 0.1);
                    }
                    // walk-on lid beyond the wall where the terrain collider was removed
                    lid(b, S, g, side, w + WALL_T, w + WALL_T + 6.5);
                }
                if (tunnel) {
                    // ceiling, and the roof top as the bed the tracks are laid on
                    sweep(b, g, S, [{ o: () => w, y: (s) => s.h + clear }, { o: () => -w, y: (s) => s.h + clear }], C.concreteDark, SURF.granite, false);
                    sweep(b, g, S, [{ o: () => -hwc - 0.4, y: (s) => s.g + 0.02 }, { o: () => hwc + 0.4, y: (s) => s.g + 0.02 }], C.bed, SURF.gravel, true);
                    // portals: headwall from the ceiling up to the parapet over the opening
                    for (const [k, dirSign] of [[0, -1], [S.length - 1, 1]] as const) {
                        const s = S[k];
                        if (onBorder(s.p) || (tunnelEnds.get(ek(s.p)) ?? 0) > 1) continue;
                        headwall(b, s, dirSign, hwc + 0.4, s.h + clear, Math.max(s.g, s.h + clear) + 0.9);
                    }
                }
                const cp = thin(S.map((s) => s.p), 0.15);
                for (let i = 0; i + 1 < cp.length; i++) cuts.push({ a: cp[i], b: cp[i + 1], hw: hwc });
            }
        }
    }
    return cuts;
}

function stations(g: Grid, pts: XZ[], h: number[]): Station[] {
    const out: Station[] = [];
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
        let tx = c[0] - a[0], tz = c[1] - a[1];
        const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        out.push({ p: pts[i], t: [tx, tz], n: [-tz, tx], h: h[i] ?? h[h.length - 1], g: sampleGrid(g, pts[i][0], pts[i][1]), s });
    }
    return out;
}

const sampleAt = (g: Grid, s: Station, o: number) => sampleGrid(g, s.p[0] + s.n[0] * o, s.p[1] + s.n[1] * o);

function runs(state: string[]) {
    const out: { k: string; a: number; b: number }[] = [];
    let a = 0;
    for (let i = 1; i <= state.length; i++) {
        if (i === state.length || state[i] !== state[a]) {
            // overlap one station into the neighbours so runs meet without gaps
            out.push({ k: state[a], a: Math.max(0, a - 1), b: Math.min(state.length - 1, i) });
            a = i;
        }
    }
    return out;
}

type Prof = { o: (s: Station) => number; y: (s: Station) => number }[];

/**
 * Sweeps a cross-section along the stations. The profile runs left to right over the top
 * (looking along the road), so face normals point outward; `flip` reverses them.
 */
function sweep(b: SurfaceBuilder, g: Grid, st: Station[], prof: Prof, col: Tint, type: number, solid: boolean, rough = 0.9, terrainNormal = false, flip = false) {
    for (let k = 0; k + 1 < prof.length; k++) {
        let prev: [number, number] | null = null;
        for (const s of st) {
            const o0 = prof[k].o(s), o1 = prof[k + 1].o(s), y0 = prof[k].y(s), y1 = prof[k + 1].y(s);
            const dO = o1 - o0, dY = y1 - y0, L = Math.hypot(dO, dY) || 1;
            let lx = -dY / L, ly = dO / L;
            if (flip) { lx = -lx; ly = -ly; }
            let nx = s.n[0] * lx, ny = ly, nz = s.n[1] * lx;
            if (terrainNormal && ly > 0.3) { const tn = normal(g, s.p[0], s.p[1]); nx = (nx + tn[0]) / 2; ny = (ny + tn[1]) / 2; nz = (nz + tn[2]) / 2; }
            const x0 = s.p[0] + s.n[0] * o0, z0 = s.p[1] + s.n[1] * o0, x1 = s.p[0] + s.n[0] * o1, z1 = s.p[1] + s.n[1] * o1;
            // texture: along the road x across-ish; horizontal faces use world xz
            const horiz = Math.abs(ly) > 0.7;
            const a = b.v(x0, y0, z0, nx, ny, nz, col, horiz ? x0 : s.s, horiz ? z0 : y0, type, rough);
            const c = b.v(x1, y1, z1, nx, ny, nz, col, horiz ? x1 : s.s, horiz ? z1 : y1, type, rough);
            if (prev) quadToward(b, prev[0], a, c, prev[1], nx, ny, nz, solid);
            prev = [a, c];
        }
    }
}

/** Triangles of quad a-b-c-d wound so the face normal agrees with (nx, ny, nz). */
function quadToward(b: SurfaceBuilder, a: number, c: number, d: number, e: number, nx: number, ny: number, nz: number, solid: boolean) {
    const p = b.pos;
    const ux = p[c * 3] - p[a * 3], uy = p[c * 3 + 1] - p[a * 3 + 1], uz = p[c * 3 + 2] - p[a * 3 + 2];
    const vx = p[e * 3] - p[a * 3], vy = p[e * 3 + 1] - p[a * 3 + 1], vz = p[e * 3 + 2] - p[a * 3 + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * nx + fy * ny + fz * nz >= 0) { b.tri(a, c, d, solid); b.tri(a, d, e, solid); }
    else { b.tri(a, d, c, solid); b.tri(a, e, d, solid); }
}

/** Axis-aligned-in-local-frame box: centre p (x, z), yaw frame (t, n), size along / across / y range. */
function box(b: SurfaceBuilder, p: XZ, t: XZ, n: XZ, along: number, across: number, y0: number, y1: number, col: Tint, type: number, solid: boolean) {
    const ha = along / 2, hc = across / 2;
    const corner = (sa: number, sc: number): XZ => [p[0] + t[0] * ha * sa + n[0] * hc * sc, p[1] + t[1] * ha * sa + n[1] * hc * sc];
    const cs: XZ[] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    for (let k = 0; k < 4; k++) {
        const A = cs[k], B = cs[(k + 1) % 4];
        const mx = (A[0] + B[0]) / 2 - p[0], mz = (A[1] + B[1]) / 2 - p[1], L = Math.hypot(mx, mz) || 1;
        const nx = mx / L, nz = mz / L;
        const i0 = b.v(A[0], y0, A[1], nx, 0, nz, col, 0, y0, type, 0.6), i1 = b.v(B[0], y0, B[1], nx, 0, nz, col, 1, y0, type, 0.6);
        const i2 = b.v(B[0], y1, B[1], nx, 0, nz, col, 1, y1, type, 0.6), i3 = b.v(A[0], y1, A[1], nx, 0, nz, col, 0, y1, type, 0.6);
        quadToward(b, i0, i1, i2, i3, nx, 0, nz, solid);
    }
    const top = cs.map((c) => b.v(c[0], y1, c[1], 0, 1, 0, col, c[0], c[1], type, 0.6));
    quadToward(b, top[0], top[1], top[2], top[3], 0, 1, 0, solid);
}

/** Steel railing: top rail along the stations at `base + height`, posts every ~2 m. */
function railing(b: SurfaceBuilder, st: Station[], off: number, base: (s: Station) => number, height: number) {
    const rail = [{ o: () => off - 0.03, y: (s: Station) => base(s) + height - 0.06 }, { o: () => off - 0.03, y: (s: Station) => base(s) + height },
        { o: () => off + 0.03, y: (s: Station) => base(s) + height }, { o: () => off + 0.03, y: (s: Station) => base(s) + height - 0.06 }];
    sweep(b, null as unknown as Grid, st, rail, C.steel, SURF.plain, false, 0.45);
    const mid = [{ o: () => off - 0.015, y: (s: Station) => base(s) + height * 0.5 }, { o: () => off + 0.015, y: (s: Station) => base(s) + height * 0.5 + 0.03 }];
    sweep(b, null as unknown as Grid, st, mid, C.steel, SURF.plain, false, 0.45);
    let next = 0;
    for (let i = 0; i + 1 < st.length; i++) {
        const a = st[i], c = st[i + 1], L = c.s - a.s;
        while (next <= c.s) {
            const f = L > 0 ? (next - a.s) / L : 0;
            const p: XZ = [a.p[0] + (c.p[0] - a.p[0]) * f + a.n[0] * off, a.p[1] + (c.p[1] - a.p[1]) * f + a.n[1] * off];
            const y = base(a) + (base(c) - base(a)) * f;
            box(b, p, a.t, a.n, 0.05, 0.05, y - 0.05, y + height, C.steel, SURF.plain, true);
            next += 2;
        }
    }
}

/** W-beam guard rail on posts beside an embankment road. */
function guardRail(b: SurfaceBuilder, st: Station[], off: number) {
    const beam = [{ o: () => off, y: (s: Station) => s.h + 0.45 }, { o: () => off, y: (s: Station) => s.h + 0.75 }];
    sweep(b, null as unknown as Grid, st, beam, tint('#a9adb0'), SURF.plain, true, 0.4, false, off > 0);
    sweep(b, null as unknown as Grid, st, beam, tint('#a9adb0'), SURF.plain, false, 0.4, false, off < 0);
    let next = 0;
    for (const s of st) if (s.s >= next) { box(b, [s.p[0] + s.n[0] * (off + Math.sign(off) * 0.08), s.p[1] + s.n[1] * (off + Math.sign(off) * 0.08)], s.t, s.n, 0.1, 0.1, s.h - 0.3, s.h + 0.7, tint('#7d8185'), SURF.plain, true); next = s.s + 4; }
}

function pier(b: SurfaceBuilder, s: Station, half: number, y0: number, y1: number) {
    // a bent of round concrete columns under a cross-beam (Street View: Hallandsvägen over
    // Knutsgatan): two columns under a deck up to ~8 m wide, three under a wider one
    const n = half * 2 > 8.5 ? 3 : 2, inset = Math.min(1.4, half * 0.35);
    for (let k = 0; k < n; k++) {
        const o = -half + inset + ((half - inset) * 2 * k) / (n - 1);
        column(b, [s.p[0] + s.n[0] * o, s.p[1] + s.n[1] * o], 0.42, y0, y1 - 0.55, C.concrete);
    }
    box(b, s.p, s.t, s.n, 1.0, half * 2 + 0.3, y1 - 0.55, y1, C.concrete, SURF.granite, true);
}

/** Round column (16 sides) from y0 to y1, solid. */
function column(b: SurfaceBuilder, c: XZ, r: number, y0: number, y1: number, col: Tint) {
    const N = 16;
    const ring = (y: number) => Array.from({ length: N }, (_, k) => {
        const a = (k / N) * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a);
        return b.v(c[0] + nx * r, y, c[1] + nz * r, nx, 0, nz, col, k / N * 2.6, y, SURF.granite, 0.6);
    });
    const lo = ring(y0), hi = ring(y1);
    for (let k = 0; k < N; k++) {
        const j = (k + 1) % N, a = ((k + 0.5) / N) * Math.PI * 2;
        quadToward(b, lo[k], lo[j], hi[j], hi[k], Math.cos(a), 0, Math.sin(a), true);
    }
}

function headwall(b: SurfaceBuilder, s: Station, dirSign: number, half: number, y0: number, y1: number) {
    const p: XZ = [s.p[0] + s.t[0] * dirSign * 0.25, s.p[1] + s.t[1] * dirSign * 0.25];
    box(b, p, s.t, s.n, 0.5, half * 2, y0, y1, C.concrete, SURF.granite, true);
}

/** Collider-only ground strip beside a trench (the terrain collider is removed there). */
function lid(b: SurfaceBuilder, st: Station[], g: Grid, side: number, o0: number, o1: number) {
    let prev: [number, number] | null = null;
    for (const s of st) {
        const a = side * o0, c = side * o1;
        const i0 = b.v(s.p[0] + s.n[0] * a, sampleAt(g, s, a), s.p[1] + s.n[1] * a, 0, 1, 0, C.grass, 0, 0, SURF.grass, 1);
        const i1 = b.v(s.p[0] + s.n[0] * c, sampleAt(g, s, c), s.p[1] + s.n[1] * c, 0, 1, 0, C.grass, 0, 0, SURF.grass, 1);
        if (prev) { b.solid.push(prev[0], i0, i1, prev[0], i1, prev[1]); }
        prev = [i0, i1];
    }
}

/** Lane / centre / edge lines on a graded carriageway (heights from the profile). */
function lines(mb: SurfaceBuilder, st: Station[], r: Road) {
    const w = r.width, major = MAJOR.has(r.kind);
    const lanes = Math.max(1, r.lanes ?? (r.oneway ? 1 : 2));
    const L: { off: number; dash: number; gap: number }[] = [];
    if (major) L.push({ off: w / 2 - 0.3, dash: 0, gap: 0 }, { off: -(w / 2 - 0.3), dash: 0, gap: 0 });
    if (!r.oneway && lanes >= 2 && (major || r.kind === 'unclassified')) L.push({ off: 0, dash: 3, gap: 9 });
    if (r.oneway) for (let i = 1; i < lanes; i++) L.push({ off: -w / 2 + (i * w) / lanes, dash: 3, gap: 9 });
    for (const ln of L) {
        for (let i = 0; i + 1 < st.length; i++) {
            const a = st[i], c = st[i + 1];
            const n = Math.max(1, Math.ceil((c.s - a.s) / 0.75));
            for (let k = 0; k < n; k++) {
                const f0 = k / n, f1 = (k + 1) / n, s0 = a.s + (c.s - a.s) * f0, s1 = a.s + (c.s - a.s) * f1;
                if (ln.dash && ((s0 + s1) / 2) % (ln.dash + ln.gap) > ln.dash) continue;
                const P = (f: number, d: number) => {
                    const x = a.p[0] + (c.p[0] - a.p[0]) * f, z = a.p[1] + (c.p[1] - a.p[1]) * f;
                    const nx = a.n[0] + (c.n[0] - a.n[0]) * f, nz = a.n[1] + (c.n[1] - a.n[1]) * f;
                    return [x + nx * (ln.off + d), a.h + (c.h - a.h) * f + 0.004, z + nz * (ln.off + d)];
                };
                const q = [P(f0, -0.05), P(f0, 0.05), P(f1, 0.05), P(f1, -0.05)].map(([x, y, z]) => mb.v(x, y, z, 0, 1, 0, C.paint, x, z, SURF.paint, 0.7));
                mb.triUp(q[0], q[1], q[2]); mb.triUp(q[0], q[2], q[3]);
            }
        }
    }
}

function segDist(p: XZ, a: XZ, c: XZ) {
    const dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const s = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(p[0] - a[0] - s * dx, p[1] - a[1] - s * dz);
}

/** Drops points closer than `tol` to the line through their neighbours' kept points (greedy). */
function thin(pts: XZ[], tol: number): XZ[] {
    if (pts.length < 3) return pts;
    const out: XZ[] = [pts[0]];
    let anchor = 0;
    for (let i = 2; i < pts.length; i++) {
        // can pts[anchor] -> pts[i] replace everything in between?
        const ok = pts.slice(anchor + 1, i).every((p) => segDist(p, pts[anchor], pts[i]) < tol);
        if (!ok) { out.push(pts[i - 1]); anchor = i - 1; }
    }
    out.push(pts[pts.length - 1]);
    return out;
}
