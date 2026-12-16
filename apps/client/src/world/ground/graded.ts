// Roads off the ground: pieces carrying `h` (absolute road-surface heights from the pipeline's
// grade.ts): bridge decks (parapets, railings, slab underside, piers), embankments on the
// approaches, and underpasses: trench ramps between retaining walls with railings, a concrete
// box passage under the track bed (roof = deck for the tracks), portal headwalls. The terrain is
// cut away along trenches / passages (returned as `cuts` for the terrain shader + collider).
import type { GenTile, XZ } from '@elmhood/town-kit';
import { UNDERPASS, bridgeOf, segDist, tunnelEdge } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint, type Tint } from './builder.ts';
import { SURF, type Cut } from './surf.ts';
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

export type Station = { p: XZ; n: XZ; t: XZ; h: number; g: number; s: number };

export function buildGraded(t: GenTile, roads: GradedRoad[], b: SurfaceBuilder, mb: SurfaceBuilder): Cut[] {
    const g = t.terrain[0];
    const cuts: Cut[] = [];
    const railPts = t.rails.map((r) => r.pts);
    const nearRail = (p: XZ, m: number) => railPts.some((pts) => pts.some((_, i) => i + 1 < pts.length && segDist(p[0], p[1], pts[i], pts[i + 1]) < m));
    // tunnel ends shared with another tunnel piece are not portals
    const tunnelEnds = new Map<string, number>();
    const ek = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    for (const r of roads) if (r.tunnel) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) tunnelEnds.set(ek(p), (tunnelEnds.get(ek(p)) ?? 0) + 1);
    // ends where another ramp or tunnel goes on
    const heightEnds = new Map<string, number>();
    for (const r of roads) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) heightEnds.set(ek(p), (heightEnds.get(ek(p)) ?? 0) + 1);
    const rampEnds = new Map<string, XZ[]>();
    for (const r of roads) if (!r.bridge) for (const [p, q] of [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]]) {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        rampEnds.set(ek(p), [...(rampEnds.get(ek(p)) ?? []), [(q[0] - p[0]) / L, (q[1] - p[1]) / L]]);
    }
    /** Where a ramp goes on as another one round a corner, both end along the line half way between them, so their walls meet. */
    const meet = (st: Station[]) => {
        for (const [s, way] of [[st[0], 1], [st[st.length - 1], -1]] as const) {
            const out = rampEnds.get(ek(s.p));
            if (out?.length !== 2) continue;
            const own = out.find((d) => (d[0] * s.t[0] + d[1] * s.t[1]) * way > 0.999) ?? out[0], other = out[own === out[0] ? 1 : 0];
            const t: XZ = [(own[0] - other[0]) * way, (own[1] - other[1]) * way], L = Math.hypot(t[0], t[1]);
            if (L > 1) { s.t = [t[0] / L, t[1] / L]; s.n = [-s.t[1], s.t[0]]; }
        }
        return st;
    };
    const onBorder = (p: XZ) => Math.abs(p[0] - t.bounds.minX) < 0.05 || Math.abs(p[0] - t.bounds.maxX) < 0.05 || Math.abs(p[1] - t.bounds.minZ) < 0.05 || Math.abs(p[1] - t.bounds.maxZ) < 0.05;

    for (const r of roads) {
        if (bridgeOf(r.edge) || tunnelEdge(r.edge)) continue;   // drawn whole (deck.ts, underpass.ts)
        const way = r.edge.split(':')[0], path = UNDERPASS.ways.includes(way) && !r.tunnel;
        const drive = DRIVE.has(r.kind), clear = drive ? 4.7 : 3.0;
        // the cycle tunnel under Hallandsvägen, and the first metres of the paths to it
        const under = UNDERPASS.ways.includes(way), tube = under && !!r.tunnel;
        let st = path ? along(g, r.pts, r.h) : stations(g, r.pts, r.h);
        if (st.length < 2) continue;
        // a tunnel mapped out past the bank it goes through is open where the ground doesn't reach its ceiling
        let [shut, open] = [0, st.length - 1];
        const covered = (s: Station) => s.g >= s.h + clear;
        if (r.tunnel && !under && !(covered(st[0]) && covered(st[open]))) {
            const fine = along(g, r.pts, r.h), [a, c] = [fine.findIndex(covered), fine.findLastIndex(covered)];
            if (a >= 0 && c > a) { st = fine; [shut, open] = [a, c]; }
        }
        if (!under && !r.bridge) meet(st);
        // back on the ground it lies as the road that goes on from there does: on the ground as it is drawn
        if (!under && !r.bridge && !r.tunnel) for (const s of [st[0], st[st.length - 1]]) if (!onBorder(s.p) && heightEnds.get(ek(s.p)) === 1 && Math.abs(s.h - s.g) < 0.6) s.h = s.g + ROAD_LIFT;
        const w = under ? 1.75 : r.width / 2;
        if (under && !tube) {
            for (const s of st) if (portalDist(s.p) > WING) for (let o = -1; o <= 1; o += 0.25) s.h = Math.max(s.h, sampleAt(g, s, o * w) + 0.03);
            // over a hump in an even slope
            for (const k of [1, -1]) for (let i = k > 0 ? 1 : st.length - 2; i >= 0 && i < st.length; i += k) st[i].h = Math.max(st[i].h, st[i - k].h - 0.13 * Math.abs(st[i].s - st[i - k].s));
        }
        const hwc = w + WALL_T + 0.03;               // terrain cut half width (just inside the wall back)
        const surf = drive ? C.asphalt : C.walk;
        // per station: embankment / trench / tunnel
        const state = st.map((s, i) => (r.tunnel && i >= shut && i <= open ? 'tunnel' : under ? (portalDist(s.p) < WING + 0.01 ? 'spur' : 'flat') : s.h - (s.g + ROAD_LIFT) > 0.3 ? 'emb' : s.h - (s.g + ROAD_LIFT) < -0.12 ? 'trench' : 'flat'));
        // as good as on the ground: not under it where it slopes across the road
        if (!under && !r.bridge) st.forEach((s, i) => { if (state[i] === 'flat') for (let o = -1; o <= 1; o += 0.5) s.h = Math.max(s.h, Math.min(s.h + 0.25, sampleAt(g, s, o * w) + 0.03)); });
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

        // its end down to the ground, which falls across it
        if (!under && !r.tunnel) for (const [s, dir] of [[st[0], -1], [st[st.length - 1], 1]] as const) {
            if (onBorder(s.p) || heightEnds.get(ek(s.p)) !== 1) continue;
            for (let o = -1; o < 1; o += 0.5) for (const face of [-1, 1]) {
                const at = (u: number, y: number) => b.v(s.p[0] + s.n[0] * u * w, y, s.p[1] + s.n[1] * u * w, s.t[0] * dir * face, 0, s.t[1] * dir * face, surf, u * w, y, SURF.asphalt, 0.92);
                const low = (u: number) => Math.min(s.h - 0.02, sampleAt(g, s, u * w) - 0.1);
                const [p, q, u, v] = [at(o, low(o)), at(o + 0.5, low(o + 0.5)), at(o + 0.5, s.h), at(o, s.h)];
                quadToward(b, p, q, u, v, s.t[0] * dir * face, 0, s.t[1] * dir * face, false);
            }
        }
        for (const run of runs(state)) {
            const S = st.slice(run.a, run.b + 1);
            if (S.length < 2) continue;
            if (run.k === 'spur') {
                // the path out of the cycle tunnel, cut into the ground: a low face of earth beside it
                for (const side of [-1, 1]) {
                    lid(b, S, g, side, w, w + 6.5);
                    for (const flip of [false, true]) sweep(b, g, S, [{ o: () => side * (w - 0.06), y: (s) => s.h - 0.1 }, { o: () => side * (w + 0.02), y: (s) => Math.max(s.h, sampleAt(g, s, side * (w + 0.02))) + 0.01 }], C.grass, SURF.grass, false, 1, false, flip);
                }
                const cp = trim(S.map((s) => s.p), 1, portalDist(S[0].p) > 0.5, portalDist(S[S.length - 1].p) > 0.5);
                for (let i = 0; i + 1 < cp.length; i++) cuts.push({ a: cp[i], b: cp[i + 1], hw: w - 0.03 });
            } else if (run.k === 'flat') {
                // close the small step between the ribbon and the ground: the street's edge down to it, a low wall up to it
                const low = (s: Station, o: number) => Math.min(s.h, sampleAt(g, s, o) - 0.05), high = (s: Station, o: number) => Math.max(s.h, sampleAt(g, s, o));
                sweep(b, g, S, [{ o: () => -w, y: (s) => low(s, -w) }, { o: () => -w, y: (s) => s.h }], surf, SURF.asphalt, false);
                sweep(b, g, S, [{ o: () => w, y: (s) => s.h }, { o: () => w, y: (s) => low(s, w) }], surf, SURF.asphalt, false);
                if (!under) {
                    sweep(b, g, S, [{ o: () => -w, y: (s) => high(s, -w) }, { o: () => -w, y: (s) => s.h }], C.concrete, SURF.plain, false);
                    sweep(b, g, S, [{ o: () => w, y: (s) => s.h }, { o: () => w, y: (s) => high(s, w) }], C.concrete, SURF.plain, false);
                }
                if (under) for (const side of [-1, 1]) lid(b, S, g, side, w, w + 6.5);
                // where the ground bulges up through it between two stations it is left out
                else for (let i = 0; i + 1 < S.length; i++) {
                    const [p, q] = [S[i], S[i + 1]];
                    const over = [0, 0.25, 0.5, 0.75, 1].some((u) => [-0.9, -0.5, 0, 0.5, 0.9].some((o) => sampleGrid(g, p.p[0] + (q.p[0] - p.p[0]) * u + p.n[0] * o * w, p.p[1] + (q.p[1] - p.p[1]) * u + p.n[1] * o * w) > p.h + (q.h - p.h) * u - 0.04));
                    if (over) cuts.push({ a: p.p, b: q.p, hw: w - 0.1, square: { a: true, b: true } });
                }
            } else if (run.k === 'emb') {
                // earth slopes 1:1.5 down to the ground, both sides
                for (const side of [-1, 1]) {
                    const top = () => side * (w + 0.3), foot = (s: Station) => side * (w + 0.3 + 1.5 * Math.max(0, s.h - s.g));
                    const prof = side < 0
                        ? [{ o: foot, y: (s: Station) => sampleAt(g, s, foot(s)) - 0.05 }, { o: top, y: (s: Station) => s.h - 0.12 }, { o: () => -w, y: (s: Station) => s.h - 0.12 }]
                        : [{ o: () => w, y: (s: Station) => s.h - 0.12 }, { o: top, y: (s: Station) => s.h - 0.12 }, { o: foot, y: (s: Station) => sampleAt(g, s, foot(s)) - 0.05 }];
                    sweep(b, g, S, prof, C.grass, SURF.grass, true, 1, true);
                }
                if (drive && S.some((s) => s.h - s.g > 1.2)) for (const side of [-1, 1]) guardRail(b, S, side * (w + 0.25));
            } else if (run.k === 'trench' || run.k === 'tunnel') {
                const tunnel = run.k === 'tunnel';
                const wall = under ? tint(UNDERPASS.walls) : C.concrete;
                const top = (s: Station, side = 0) => under && !tunnel ? Math.max(s.h + 0.2, sampleAt(g, s, side * (w + WALL_T)) + 0.12) : tunnel ? Math.max(s.g, s.h + clear + 0.6) : Math.max(side ? sampleAt(g, s, side * (w + WALL_T)) : s.g, s.h) + 0.9;
                for (const side of [-1, 1]) {
                    const wi = side * w, wo = side * (w + WALL_T);
                    const inner = (s: Station) => (tunnel ? s.h + clear : top(s)), crest = (s: Station) => top(s, side);
                    const foot = (s: Station) => Math.min(sampleAt(g, s, wo) - 0.4, under ? Infinity : s.h - 0.05);
                    const prof = side < 0
                        ? [{ o: () => wo, y: foot }, { o: () => wo, y: crest }, { o: () => wi, y: crest }, { o: () => wi, y: (s: Station) => s.h - 0.05 }]
                        : [{ o: () => wi, y: (s: Station) => s.h - 0.05 }, { o: () => wi, y: crest }, { o: () => wo, y: crest }, { o: () => wo, y: foot }];
                    if (tunnel) {
                        // inner face only up to the ceiling; the roof closes it
                        sweep(b, g, S, side < 0 ? [{ o: () => wi, y: inner }, { o: () => wi, y: (s) => s.h - 0.05 }] : [{ o: () => wi, y: (s) => s.h - 0.05 }, { o: () => wi, y: inner }], wall, SURF.granite, true);
                    } else {
                        sweep(b, g, S, prof, wall, SURF.granite, true);
                        if (!under) railing(b, S, side * (w + WALL_T / 2), crest, RAIL_H - 0.1);
                    }
                    // walk-on lid beyond the wall where the terrain collider was removed
                    lid(b, S, g, side, w + WALL_T, w + WALL_T + 6.5);
                }
                if (tunnel) {
                    // ceiling, and the roof top as the bed the tracks are laid on
                    sweep(b, g, S, [{ o: () => w, y: (s) => s.h + clear }, { o: () => -w, y: (s) => s.h + clear }], C.concreteDark, SURF.granite, false);
                    if (S.some((s) => nearRail(s.p, 4))) sweep(b, g, S, [{ o: () => -hwc - 0.4, y: (s) => s.g + 0.02 }, { o: () => hwc + 0.4, y: (s) => s.g + 0.02 }], C.bed, SURF.gravel, true);
                    // ... or, under a street, the grass between its lanes, close under the ground it stands in for
                    else {
                        // (a bank of earth where the ground falls away before the portals)
                        const roof = along(g, S.map((s) => s.p), S.map((s) => s.h)), o = hwc + 0.4;
                        const bank = (s: Station, u: number) => Math.max(sampleAt(g, s, u), s.h + clear + 0.3 - Math.max(0, Math.abs(u) - o) * BANK);
                        const us = [-o - 3, -o - 1.5, -o, -o / 3, o / 3, o, o + 1.5, o + 3];
                        for (let k = 0; k + 1 < us.length; k++) sweep(b, g, roof, [{ o: () => us[k], y: (s) => bank(s, us[k]) - (Math.abs(us[k]) > o ? 0.03 : 0) }, { o: () => us[k + 1], y: (s) => bank(s, us[k + 1]) - (Math.abs(us[k + 1]) > o ? 0.03 : 0) }], C.grass, SURF.grass, true, 1, true);
                    }
                    // portals: headwall from the ceiling up to the parapet over the opening
                    for (const [k, dirSign] of [[0, -1], [S.length - 1, 1]] as const) {
                        const s = S[k];
                        if (onBorder(s.p) || (tunnelEnds.get(ek(s.p)) ?? 0) > 1) continue;
                        const up = Math.max(under ? 0 : s.g, s.h + clear) + 0.9;
                        headwall(b, s, dirSign, hwc + 0.4, s.h + clear - (under ? 0.35 : 0), up, wall);
                        // its floor a little out, under the path that bends away
                        if (under) {
                            const out = [-0.6, 2.4].map((e): Station => ({ ...s, p: [s.p[0] + s.t[0] * dirSign * e, s.p[1] + s.t[1] * dirSign * e] }));
                            sweep(b, g, out, [{ o: () => -hwc - 0.1, y: (q) => q.h - 0.03 }, { o: () => hwc + 0.1, y: (q) => q.h - 0.03 }], surf, SURF.asphalt, true);
                        }
                        // the bank either side of the opening held back too, by walls that slope down with it
                        if (under) for (const side of [-1, 1]) {
                            const end = [-0.01, 0.5].map((e): Station => ({ ...s, p: [s.p[0] + s.t[0] * dirSign * e, s.p[1] + s.t[1] * dirSign * e] }));
                            if (dirSign < 0) end.reverse();
                            const os = [w, hwc + 0.4, ...[1, 2, 3].map((k) => hwc + 0.4 + k)], crest = (o: number) => Math.max(s.h + 0.15, up - Math.max(0, o - hwc - 0.4) * BANK);
                            const prof = [{ o: () => side * w, y: () => s.h - 0.5 }, ...os.map((o) => ({ o: () => side * o, y: () => crest(o) })), { o: () => side * (hwc + 3.4), y: () => s.h - 1 }];
                            sweep(b, g, end, side > 0 ? prof : prof.reverse(), wall, SURF.granite, true);
                            // its two faces
                            for (const [k, dir] of [[0, -1], [1, 1]] as const) for (let i = 0; i + 1 < os.length; i++) {
                                const at = (o: number, y: number) => b.v(end[k].p[0] + s.n[0] * side * o, y, end[k].p[1] + s.n[1] * side * o, s.t[0] * dir, 0, s.t[1] * dir, wall, o, y, SURF.granite, 1);
                                const [p, q, u, v] = [at(os[i], s.h - 1), at(os[i + 1], s.h - 1), at(os[i + 1], crest(os[i + 1])), at(os[i], crest(os[i]))];
                                quadToward(b, p, q, u, v, s.t[0] * dir, 0, s.t[1] * dir, true);
                            }
                        }
                    }
                }
                if (!under) {
                    // the ground is cut squarely where the walls end, and just inside their backs
                    const ends = [run.a, run.b].map((i) => {
                        if (state[i] !== 'trench' && state[i] !== 'tunnel') return true;
                        return (i === 0 || i === st.length - 1) && !onBorder(st[i].p) && (rampEnds.get(ek(st[i].p))?.length ?? 0) < 2;
                    });
                    if (!tunnel) for (const [k, dir] of [[0, -1], [1, 1]] as const) if (ends[k]) for (const side of [-1, 1]) {
                        const s = S[k ? S.length - 1 : 0], foot = Math.min(s.h, sampleAt(g, s, side * (w + WALL_T))) - 0.4;
                        const at = (o: number, y: number) => b.v(s.p[0] + s.n[0] * side * o, y, s.p[1] + s.n[1] * side * o, s.t[0] * dir, 0, s.t[1] * dir, wall, o, y, SURF.granite, 1);
                        const [p, q, u, v] = [at(w, foot), at(w + WALL_T, foot), at(w + WALL_T, top(s, side)), at(w, top(s, side))];
                        quadToward(b, p, q, u, v, s.t[0] * dir, 0, s.t[1] * dir, true);
                    }
                    // over the tile's edge, where the next tile draws it, it runs on as far as its one side still lies in this one
                    const past = (i: number, dir: number): XZ[] => {
                        const { p, t: d } = st[i];
                        if ((i !== 0 && i !== st.length - 1) || !onBorder(p) || (state[i] !== 'trench' && state[i] !== 'tunnel')) return [];
                        const along = Math.abs(p[0] - t.bounds.minX) < 0.05 || Math.abs(p[0] - t.bounds.maxX) < 0.05 ? 0 : 1, across = Math.max(0.35, Math.abs(d[along])), on = ((w + WALL_T) * Math.abs(d[1 - along])) / across;
                        return [[p[0] + d[0] * dir * on, p[1] + d[1] * dir * on]];
                    };
                    const line = thin([...past(run.a, -1), ...S.map((s) => s.p), ...past(run.b, 1)], 0.15), last = line.length - 2;
                    for (let i = 0; i <= last; i++) {
                        const square = { ...(i === 0 && ends[0] ? { a: true } : {}), ...(i === last && ends[1] ? { b: true } : {}) };
                        cuts.push({ a: line[i], b: line[i + 1], hw: w + WALL_T - 0.03, ...(square.a || square.b ? { square } : {}) });
                    }
                    continue;
                }
                // its round ends not out past the portals or the walls
                const cp = thin(trim(S.map((s) => s.p), 0.8, tunnel && !onBorder(S[0].p) || !tunnel && portalDist(S[0].p) > 0.5, tunnel && !onBorder(S[S.length - 1].p) || !tunnel && portalDist(S[S.length - 1].p) > 0.5), 0.15);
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

const WING = 4;          // the cycle tunnel's wing walls along its paths, metres
const BANK = 0.8;        // how steeply the earth over it and the walls by its portals fall, metres a metre
/** How far a point is from the nearer end of the cycle tunnel under Hallandsvägen. */
const portalDist = (p: XZ) => Math.min(...UNDERPASS.lines[0].slice(0, 2).map(([x, z]) => Math.hypot(p[0] - x, p[1] - z)));

/** A line without its first or last `d` metres. */
function trim(pts: XZ[], d: number, head: boolean, tail: boolean): XZ[] {
    const cut = (l: XZ[]) => {
        let left = d;
        for (let i = 0; i + 1 < l.length; i++) {
            const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
            if (L > left) return [[l[i][0] + ((l[i + 1][0] - l[i][0]) * left) / L, l[i][1] + ((l[i + 1][1] - l[i][1]) * left) / L] as XZ, ...l.slice(i + 1)];
            left -= L;
        }
        return l.slice(-1);
    };
    const a = head ? cut(pts) : pts;
    return tail ? cut(a.slice().reverse()).reverse() : a;
}

/** A point at least every metre. */
function finely(pts: XZ[]): XZ[] {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
        const [a, c] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]));
        for (let k = 1; k <= n; k++) out.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
    }
    return out;
}

/** Stations a metre apart. */
function along(g: Grid, pts: XZ[], h: number[]): Station[] {
    const P = finely(pts), st = stations(g, P, []);
    for (const s of st) {
        let best = Infinity;
        for (let i = 0; i + 1 < pts.length; i++) {
            const [a, c] = [pts[i], pts[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1];
            const u = Math.max(0, Math.min(1, ((s.p[0] - a[0]) * dx + (s.p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
            const d = Math.hypot(s.p[0] - a[0] - dx * u, s.p[1] - a[1] - dz * u);
            if (d < best) { best = d; s.h = h[i] + (h[i + 1] - h[i]) * u; }
        }
    }
    return st;
}

const sampleAt = (g: Grid, s: Station, o: number) => sampleGrid(g, s.p[0] + s.n[0] * o, s.p[1] + s.n[1] * o);

function runs(state: string[]) {
    const out: { k: string; a: number; b: number }[] = [];
    let a = 0;
    for (let i = 1; i <= state.length; i++) {
        if (i === state.length || state[i] !== state[a]) {
            // overlap one station into the neighbours so runs meet without gaps (a tunnel ends at its portals: they come to it)
            const o = state[a] === 'tunnel' ? 0 : 1;
            out.push({ k: state[a], a: Math.max(0, a - o), b: Math.min(state.length - 1, i - 1 + o) });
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
export function sweep(b: SurfaceBuilder, g: Grid, st: Station[], prof: Prof, col: Tint, type: number, solid: boolean, rough = 0.9, terrainNormal = false, flip = false) {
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
export function box(b: SurfaceBuilder, p: XZ, t: XZ, n: XZ, along: number, across: number, y0: number, y1: number, col: Tint, type: number, solid: boolean, below = false) {
    const ha = along / 2, hc = across / 2;
    const corner = (sa: number, sc: number): XZ => [p[0] + t[0] * ha * sa + n[0] * hc * sc, p[1] + t[1] * ha * sa + n[1] * hc * sc];
    prism(b, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], () => y0, () => y1, col, type, solid, below);
}

/** A block on any four corners in order, its foot and its top at the height `y0` and `y1` say for each. */
export function prism(b: SurfaceBuilder, cs: XZ[], y0: (p: XZ) => number, y1: (p: XZ) => number, col: Tint, type: number, solid: boolean, below = false) {
    const p: XZ = [(cs[0][0] + cs[2][0]) / 2, (cs[0][1] + cs[2][1]) / 2];
    for (let k = 0; k < 4; k++) {
        const A = cs[k], B = cs[(k + 1) % 4], long = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
        // square to the side, away from the middle
        let nx = -(B[1] - A[1]) / long, nz = (B[0] - A[0]) / long;
        if (nx * (A[0] - p[0]) + nz * (A[1] - p[1]) < 0) { nx = -nx; nz = -nz; }
        const i0 = b.v(A[0], y0(A), A[1], nx, 0, nz, col, 0, y0(A), type, 0.6), i1 = b.v(B[0], y0(B), B[1], nx, 0, nz, col, 1, y0(B), type, 0.6);
        const i2 = b.v(B[0], y1(B), B[1], nx, 0, nz, col, 1, y1(B), type, 0.6), i3 = b.v(A[0], y1(A), A[1], nx, 0, nz, col, 0, y1(A), type, 0.6);
        quadToward(b, i0, i1, i2, i3, nx, 0, nz, solid);
    }
    plate(b, cs, y1, 1, col, type, solid);
    if (below) plate(b, cs, y0, -1, col, type, solid);
}

/** A flat piece on four corners in order, seen from above (`up` 1) or from below (-1). */
export function plate(b: SurfaceBuilder, cs: XZ[], y: (p: XZ) => number, up: 1 | -1, col: Tint, type: number, solid: boolean, rough = 0.6) {
    const v = cs.map((c) => b.v(c[0], y(c), c[1], 0, up, 0, col, c[0], c[1], type, rough));
    quadToward(b, v[0], v[1], v[2], v[3], 0, up, 0, solid);
}

/** Steel railing: top rail along the stations at `base + height`, posts every ~2 m. */
export function railing(b: SurfaceBuilder, st: Station[], off: number, base: (s: Station) => number, height: number) {
    const rail = [{ o: () => off - 0.03, y: (s: Station) => base(s) + height - 0.06 }, { o: () => off - 0.03, y: (s: Station) => base(s) + height },
        { o: () => off + 0.03, y: (s: Station) => base(s) + height }, { o: () => off + 0.03, y: (s: Station) => base(s) + height - 0.06 }];
    sweep(b, null as unknown as Grid, st, rail, C.steel, SURF.plain, false, 0.45);
    const mid = [{ o: () => off - 0.015, y: (s: Station) => base(s) + height * 0.5 }, { o: () => off + 0.015, y: (s: Station) => base(s) + height * 0.5 + 0.03 }];
    sweep(b, null as unknown as Grid, st, mid, C.steel, SURF.plain, false, 0.45);
    let next = st[0].s;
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
export function column(b: SurfaceBuilder, c: XZ, r: number, y0: number, y1: number, col: Tint, below = false) {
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
    if (!below) return;
    const mid = b.v(c[0], y0, c[1], 0, -1, 0, col, 0, 0, SURF.plain, 0.6), rim = ring(y0);
    for (let k = 0; k < N; k++) b.tri(mid, rim[k], rim[(k + 1) % N], false);
}

function headwall(b: SurfaceBuilder, s: Station, dirSign: number, half: number, y0: number, y1: number, col = C.concrete) {
    const p: XZ = [s.p[0] + s.t[0] * dirSign * 0.25, s.p[1] + s.t[1] * dirSign * 0.25];
    box(b, p, s.t, s.n, 0.5, half * 2, y0, y1, col, SURF.granite, true, true);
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

/** Drops points closer than `tol` to the line through their neighbours' kept points (greedy). */
function thin(pts: XZ[], tol: number): XZ[] {
    if (pts.length < 3) return pts;
    const out: XZ[] = [pts[0]];
    let anchor = 0;
    for (let i = 2; i < pts.length; i++) {
        // can pts[anchor] -> pts[i] replace everything in between?
        const ok = pts.slice(anchor + 1, i).every((p) => segDist(p[0], p[1], pts[anchor], pts[i]) < tol);
        if (!ok) { out.push(pts[i - 1]); anchor = i - 1; }
    }
    out.push(pts[pts.length - 1]);
    return out;
}
