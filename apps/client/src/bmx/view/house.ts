// The factory as it is drawn, made from the level (level.ts): walls with their windows, slabs, pillars, ramps, rails, and
// what hangs under the ceilings. One piece for each storey and one for the wing.
import { Matrix4, type BufferGeometry } from 'three';
import { LOWLIFT, DOORS, HOLES, LIFT, MAT, PILLARS, ROOF, SLAB, T, WING, X, Z, heightOn, placeAt, type Block, type Level, type Pane } from '../level.ts';
import { Build, type P } from './build.ts';
import { putThings } from './things.ts';

type Hole = [a0: number, a1: number, y0: number, y1: number];
/** A wall with holes in it, seen from both sides, `thick` deep. `at(a, y, d)`: a point of it, d metres in from its inner face. */
function pierced(b: Build, a0: number, a1: number, y0: number, y1: number, holes: Hole[], thick: number, at: (a: number, y: number, d: number) => P, inward: P, outerToo: boolean) {
    const A = [...new Set([a0, a1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((v) => v >= a0 && v <= a1).sort((p, q) => p - q), Y = [...new Set([y0, y1, ...holes.flatMap((h) => [h[2], h[3]])])].filter((v) => v >= y0 && v <= y1).sort((p, q) => p - q), back: P = [-inward[0], -inward[1], -inward[2]];
    for (let j = 0; j < Y.length - 1; j++) { let from = -1; for (let i = 0; i <= A.length - 1; i++) {
        const open = i === A.length - 1 || holes.some((h) => A[i]! >= h[0] && A[i + 1]! <= h[1] && Y[j]! >= h[2] && Y[j + 1]! <= h[3]);
        if (!open && from < 0) from = i; if (open && from >= 0) { const p = A[from]!, q = A[i]!, u = Y[j]!, w = Y[j + 1]!; b.quad([at(p, u, 0), at(q, u, 0), at(q, w, 0), at(p, w, 0)], inward); if (outerToo) b.quad([at(p, u, thick), at(q, u, thick), at(q, w, thick), at(p, w, thick)], back); from = -1; }
    } }
    const along: P = [Math.abs(at(1, 0, 0)[0] - at(0, 0, 0)[0]), 0, Math.abs(at(1, 0, 0)[2] - at(0, 0, 0)[2])], less: P = [-along[0], 0, -along[2]];
    for (const [p, q, u, w] of holes) { b.quad([at(p, u, 0), at(q, u, 0), at(q, u, thick), at(p, u, thick)], [0, 1, 0]); b.quad([at(p, w, 0), at(q, w, 0), at(q, w, thick), at(p, w, thick)], [0, -1, 0]); b.quad([at(p, u, 0), at(p, w, 0), at(p, w, thick), at(p, u, thick)], along); b.quad([at(q, u, 0), at(q, w, 0), at(q, w, thick), at(q, u, thick)], less); }
}
const holeOf = (p: Pane): Hole => { const a = p.out % 2 ? p.z : p.x; return [a - p.w / 2, a + p.w / 2, p.y - p.h / 2, p.y + p.h / 2]; };
/** Three casements of two by five panes, in white bars, and the light outside behind them. */
function windowIn(b: Build, glass: Build, p: Pane, at: (a: number, y: number, d: number) => P, inward: P) {
    const [a0, a1, y0, y1] = holeOf(p), bar = (u0: number, u1: number, v0: number, v1: number, d0 = 0.28, d1 = 0.40) => { const s = at(u0, v0, d1), e = at(u1, v1, d0); b.box(Math.min(s[0], e[0]), Math.max(s[0], e[0]), v0, v1, Math.min(s[2], e[2]), Math.max(s[2], e[2])); };
    b.as(MAT.steel, '#dfe0d6', 0.01); bar(a0, a1, y0, y0 + 0.09); bar(a0, a1, y1 - 0.09, y1); const w = (a1 - a0) / 3, rows = p.w > 4 ? 5 : 6;
    for (let i = 0; i <= 3; i++) { const u = a0 + w * i, k = i % 3 ? 0.06 : 0.09; bar(Math.max(a0, u - k), Math.min(a1, u + k), y0, y1); if (i < 3) bar(u + w / 2 - 0.018, u + w / 2 + 0.018, y0, y1, 0.32, 0.37); } for (let j = 1; j < rows; j++) { const v = y0 + ((y1 - y0) * j) / rows; bar(a0, a1, v - 0.018, v + 0.018, 0.32, 0.37); }
    glass.as(MAT.glass).quad([at(a0, y0, 0.42), at(a1, y0, 0.42), at(a1, y1, 0.42), at(a0, y1, 0.42)], inward);
}
/** A ramp, a box: its top along its profile, its sides down to its foot. */
function block(b: Build, q: Block) {
    const long = q.dir % 2 ? q.x1 - q.x0 : q.z1 - q.z0, wide = q.dir % 2 ? q.z1 - q.z0 : q.x1 - q.x0, pt = (s: number, t: number, y: number): P => (q.dir === 0 ? [q.x0 + t, y, q.z0 + s] : q.dir === 1 ? [q.x0 + s, y, q.z0 + t] : q.dir === 2 ? [q.x0 + t, y, q.z1 - s] : [q.x1 - s, y, q.z0 + t]);
    const flat = q.prof.length === 1, prof = flat ? [[0, q.top], [long, q.top]] as const : q.prof, way = pt(1, 0, 0), zero = pt(0, 0, 0), fx = way[0] - zero[0], fz = way[2] - zero[2];
    b.as(q.mat, q.tint, q.mat === MAT.ply ? 1 : 0);
    const nAt = (i: number): P => { const a = prof[Math.max(0, i - 1)]!, c = prof[Math.min(prof.length - 1, i + 1)]!, m = (c[1] - a[1]) / (c[0] - a[0] || 1), l = Math.hypot(1, m); return [(-fx * m) / l, 1 / l, (-fz * m) / l]; };
    let l = 0; const rows = prof.map((p, i) => { if (i) l += Math.hypot(p[0] - prof[i - 1]![0], p[1] - prof[i - 1]![1]); const n = flat ? ([0, 1, 0] as P) : nAt(i), foot = flat ? 1 : 0.55 + 0.45 * Math.min(1, (p[1] - q.base) / 0.5 + (i && i < prof.length - 1 ? 0.3 : 0)); return [b.point(pt(p[0], 0, p[1]), n, foot, 0, l), b.point(pt(p[0], wide, p[1]), n, foot, wide, l)] as const; });
    const turned = fx + -fz > 0; // (which way round the corners go)
    for (let i = 1; i < rows.length; i++) { const [a, c] = rows[i - 1]!, [d, e] = rows[i]!; if (turned) { b.tri(a, c, e); b.tri(a, e, d); } else { b.tri(a, e, c); b.tri(a, d, e); } }
    b.extra = 0; const side = (t: number, n: P) => { for (let i = 1; i < prof.length; i++) { const p = prof[i - 1]!, r = prof[i]!; if (p[1] - q.base < 0.01 && r[1] - q.base < 0.01) continue; b.quad([pt(p[0], t, q.base), pt(r[0], t, q.base), pt(r[0], t, r[1]), pt(p[0], t, p[1])], n, [0.45, 0.45, 1, 1], [[p[0], q.base], [r[0], q.base], [r[0], r[1]], [p[0], p[1]]]); } };
    const left: P = q.dir % 2 ? [0, 0, -1] : [-1, 0, 0], right: P = [-left[0], 0, -left[2]]; side(0, left); side(wide, right);
    for (const [s, h, w] of [[0, prof[0]![1], -1], [long, prof[prof.length - 1]![1], 1]] as const) if (h - q.base > 0.02) b.quad([pt(s, 0, q.base), pt(s, wide, q.base), pt(s, wide, h), pt(s, 0, h)], [fx * w, 0, fz * w], [0.45, 0.45, 1, 1]);
    // a steel lip where a kicker or a quarterpipe ends, and one along the edges of what is ground
    if (!flat && prof[prof.length - 1]![1] > prof[0]![1] + 0.4 && prof[prof.length - 1]![1] - prof[prof.length - 2]![1] > 0.03) { b.as(MAT.steel, '#9aa0a3', 0.6); const e = prof[prof.length - 1]!; b.pipe([pt(e[0], 0, e[1]), pt(e[0], wide, e[1])], 0.035, 8); }
}

export type House = { /** 0..3 the storeys, 4 the wing */ rooms: BufferGeometry[]; glass: BufferGeometry; /** what keeps the sun out */ shade: BufferGeometry[] };
export function makeHouse(l: Level): House {
    const rooms = [0, 1, 2, 3, 4].map(() => new Build()), glass = new Build(), roof = new Build(), inRoom = (y: number, z: number) => rooms[placeAt(y, z)]!;
    // ---- the outer walls, storey by storey
    for (let k = 0; k < 4; k++) {
        const b = rooms[k]!, y0 = k * T, y1 = y0 + T, mine = l.panes.filter((p) => p.y > y0 && p.y < y1 && (p.z <= Z + 0.1 && Math.abs(p.x) <= X)).filter((p) => !(Math.abs(p.z) > Z + 0.5));
        const sides: [Pane['out'], (a: number, y: number, d: number) => P, P, number][] = [[2, (a, y, d) => [a, y, -Z - d], [0, 0, 1], X], [0, (a, y, d) => [a, y, Z + d], [0, 0, -1], X], [1, (a, y, d) => [X + d, y, a], [-1, 0, 0], Z], [3, (a, y, d) => [-X - d, y, a], [1, 0, 0], Z]];
        for (const [out, at, inward, reach] of sides) {
            const panes = mine.filter((p) => p.out === out), holes = panes.map(holeOf); if (out === 0 && k === 0) for (const [d0, d1, top] of DOORS) holes.push([d0, d1, y0, top]);
            b.as(MAT.wall); pierced(b, -reach - (out % 2 ? 0 : 0.8), reach + (out % 2 ? 0 : 0.8), y0, y1, holes, 0.8, at, inward, out !== 0 || true); for (const p of panes) windowIn(b, glass, p, at, inward);
        }
        // the slab over it: its underside, and the floor itself
        const h = HOLES[(k + 1) as 1], tops = HOLES[k as 1], lift = LIFT, rects = (o?: readonly number[]): [number, number, number, number][] => (o ? [[-X, o[0]!, -Z, Z], [o[1]!, X, -Z, Z], [o[0]!, o[1]!, -Z, o[2]!], [o[0]!, o[1]!, o[3]!, Z]] : [[-X, X, -Z, Z]]);
        b.as(k ? MAT.wood : MAT.concrete); for (const [x0, x1, z0, z1] of rects(tops)) b.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, 1, 0]);
        const u = y1 - SLAB; b.as(MAT.ceiling); for (const [x0, x1, z0, z1] of rects(h)) b.quad([[x0, u, z0], [x1, u, z0], [x1, u, z1], [x0, u, z1]], [0, -1, 0]);
        if (h) { const [x0, x1, z0, z1] = h; b.as(MAT.steel, '#e8b02a'); const e = 0.05; b.box(x0, x1, u, y1 + 0.005, z0, z0 + e); b.box(x0, x1, u, y1 + 0.005, z1 - e, z1); b.box(x0, x0 + e, u, y1 + 0.005, z0, z1); b.box(x1 - e, x1, u, y1 + 0.005, z0, z1); }
        // what hangs under the ceiling: tubes, the cable ladder, pipes, a fan's duct
        for (let r = 0; r < 3; r++) for (let x = -54; x <= 54; x += 6) { const z = (r - 1) * 14, over = h && x + 2 > h[0] && x - 2 < h[1] && z > h[2] && z < h[3]; if (over) continue; b.as(MAT.steel, '#cfd2cc', 0.01); b.box(x - 1.7, x + 1.7, y0 + 6.42, y0 + 6.52, z - 0.16, z + 0.16); b.pipe([[x - 1.3, y0 + 6.5, z], [x - 1.3, u, z]], 0.012, 4, false); b.pipe([[x + 1.3, y0 + 6.5, z], [x + 1.3, u, z]], 0.012, 4, false); b.as(MAT.glow, ['#ffc98a', '#fff0c8', k === 2 ? ['#ff62c8', '#dfe8ff', '#4ce6ff'][r]! : '#ffffff', '#e2ffec'][k]!, r + 1); for (const o of [-0.07, 0.07]) b.pipe([[x - 1.55, y0 + 6.38, z + o], [x + 1.55, y0 + 6.38, z + o]], 0.035, 6); }
        const red = ['#a33527', '#b0b4ad', '#3b6f86', '#b0b4ad'][k]!; b.as(MAT.steel, red, 0.2); const clear = (z: number) => !h || z < h[2] - 0.5 || z > h[3] + 0.5;
        for (const [z, r] of [[-18.6, 0.11], [-18.25, 0.07], [9.4, 0.09], [18.8, 0.14]] as const) if (clear(z)) b.pipe([[-56.5, u - 0.3, z], [56.5, u - 0.3, z]], r, 10);
        b.as(MAT.steel, '#9aa29e', 0.35); if (clear(-9.5)) { b.pipe([[-50, u - 0.55, -10.2], [6, u - 0.55, -10.2]], 0.42, 14); for (let x = -46; x < 4; x += 8) b.box(x - 0.35, x + 0.35, u - 1.25, u - 0.9, -10.5, -9.9); }
        void lift;
    }
    // ---- pillars, with a wider head under the slab
    for (const [x, z, y0, y1, r] of PILLARS) { const b = inRoom(y0, z), stripe = z > Z || y0 === 0 ? 1 : 0; if (z > Z) { b.as(MAT.steel, '#39535c'); b.box(x - r, x + r, y0, y1, z - 0.06, z + 0.06, { foot: 0.5 }); b.box(x - r, x - r + 0.07, y0, y1, z - r, z + r, { foot: 0.5 }); b.box(x + r - 0.07, x + r, y0, y1, z - r, z + r, { foot: 0.5 }); continue; } b.as(MAT.wall, '#ffffff', stripe); const c = r * 0.72, ring: [number, number][] = [[x - r, z - c], [x - c, z - r], [x + c, z - r], [x + r, z - c], [x + r, z + c], [x + c, z + r], [x - c, z + r], [x - r, z + c]]; ring.forEach((p, i) => { const q = ring[(i + 1) % 8]!, mx = (p[0] + q[0]) / 2 - x, mz = (p[1] + q[1]) / 2 - z, m = Math.hypot(mx, mz); b.quad([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1 - 0.5, q[1]], [p[0], y1 - 0.5, p[1]]], [mx / m, 0, mz / m], [0.5, 0.5, 1, 1]); const w = 2.1, e: P = [x + (p[0] - x) * w, y1, z + (p[1] - z) * w], f: P = [x + (q[0] - x) * w, y1, z + (q[1] - z) * w]; b.quad([[p[0], y1 - 0.5, p[1]], [q[0], y1 - 0.5, q[1]], f, e], [(mx / m) * 0.7, -0.7, (mz / m) * 0.7]); }); }
    // ---- everything one rides on
    for (const q of l.blocks) { if (q.own) continue; const mid = heightOn(q, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2); block(q.z0 >= Z - 0.1 && q.base < 0 ? rooms[4]! : inRoom(Math.min(q.base + 0.1, mid), (q.z0 + q.z1) / 2), q); }
    for (const r of l.rails) { const b = inRoom(r.ay - 0.9, (r.az + r.bz) / 2); if (!r.pipe) { b.as(MAT.steel, '#aab0b2', 0.7); b.pipe([[r.ax, r.ay - 0.035, r.az], [r.bx, r.by - 0.035, r.bz]], 0.032, 6); continue; } b.as(MAT.steel, '#d7dbdc', 0.9); b.pipe([[r.ax, r.ay - 0.045, r.az], [r.bx, r.by - 0.045, r.bz]], 0.05, 10); const n = Math.max(1, Math.round(Math.hypot(r.bx - r.ax, r.bz - r.az) / 3)); const hit = { h: 0, gx: 0, gz: 0, b: null }; for (let i = 0; i <= n; i++) { const t = (i + 0.02) / (n + 0.04), x = r.ax + (r.bx - r.ax) * t, y = r.ay + (r.by - r.ay) * t, z = r.az + (r.bz - r.az) * t, g = l.ground(x, z, y - 0.08, 0, hit).h; if (y - g > 0.15 && y - g < 2) { b.as(MAT.steel, '#c2452e', 0); b.pipe([[x, g, z], [x, y - 0.05, z]], 0.032, 8, false); b.pipe([[x, g, z], [x, g + 0.015, z]], 0.11, 8); } } }
    // ---- the lift: its gates, its light, its rails up the shaft
    for (let k = 0; k < 4; k++) { const b = rooms[k]!, y = k * T; b.as(MAT.steel, '#e8b02a'); b.box(LIFT.x0 - 0.3, LIFT.x1 + 0.3, y + 4.6, y + 4.95, LIFT.z0 - 0.12, LIFT.z0 + 0.1); b.box(LIFT.x0 - 0.3, LIFT.x0, y, y + 4.6, LIFT.z0 - 0.12, LIFT.z0 + 0.1); b.box(LIFT.x1, LIFT.x1 + 0.3, y, y + 4.6, LIFT.z0 - 0.12, LIFT.z0 + 0.1); b.as(MAT.steel, '#4a5550'); for (let i = 0; i <= 16; i++) { const x = LIFT.x0 + (i * 6) / 16; b.box(x - 0.02, x + 0.02, y + 3.1, y + 4.6, LIFT.z0 - 0.03, LIFT.z0 + 0.01); } b.box(LIFT.x0, LIFT.x1, y + 3.05, y + 3.15, LIFT.z0 - 0.05, LIFT.z0 + 0.03); b.as(MAT.glow, '#fff2c0'); b.box(30.2, 31.8, y + 6.5, y + 6.6, 17.3, 17.7); b.as(MAT.glow, '#54ff7a'); b.box(30.8, 31.2, y + 4.7, y + 4.85, LIFT.z0 - 0.15, LIFT.z0 - 0.11); }
    { const b = rooms[4]!, f = WING.floor; b.as(MAT.concrete); b.quad([[LIFT.x0, f, LIFT.z0], [LIFT.x1, f, LIFT.z0], [LIFT.x1, f, Z + 0.8], [LIFT.x0, f, Z + 0.8]], [0, 1, 0]); b.as(MAT.wall); b.quad([[LIFT.x0, f, LIFT.z0], [LIFT.x1, f, LIFT.z0], [LIFT.x1, -SLAB, LIFT.z0], [LIFT.x0, -SLAB, LIFT.z0]], [0, 0, 1]); b.quad([[LIFT.x0, f, LIFT.z0], [LIFT.x0, f, Z + 0.8], [LIFT.x0, -SLAB, Z + 0.8], [LIFT.x0, -SLAB, LIFT.z0]], [1, 0, 0]); b.quad([[LIFT.x1, f, LIFT.z0], [LIFT.x1, f, Z + 0.8], [LIFT.x1, -SLAB, Z + 0.8], [LIFT.x1, -SLAB, LIFT.z0]], [-1, 0, 0]); b.as(MAT.ceiling); b.quad([[LIFT.x0, -SLAB, LIFT.z0], [LIFT.x1, -SLAB, LIFT.z0], [LIFT.x1, -SLAB, Z + 0.8], [LIFT.x0, -SLAB, Z + 0.8]], [0, -1, 0]); b.as(MAT.steel, '#e8b02a'); b.box(LIFT.x0 - 0.2, LIFT.x1 + 0.2, -0.75, -0.45, Z + 0.78, Z + 0.95); b.as(MAT.glow, '#54ff7a'); b.box(30.7, 31.3, -0.68, -0.52, Z + 0.94, Z + 0.98); b.as(MAT.glow, '#fff2c0'); b.box(30.4, 31.6, -0.72, -0.66, 17.6, 17.9); }
    // ---- the wing
    {
        const b = rooms[4]!, { x0, x1, z0, z1, floor: f, eave, ridge } = WING, mid = (x0 + x1) / 2, back = Z + 0.8; b.as(MAT.concrete).quad([[x0, f, back], [x1, f, back], [x1, f, z1], [x0, f, z1]], [0, 1, 0]);
        const side = l.panes.filter((p) => p.z > Z + 1); for (const [out, at, inward] of [[3, (a: number, y: number, d: number): P => [x0 - d, y, a], [1, 0, 0]], [1, (a: number, y: number, d: number): P => [x1 + d, y, a], [-1, 0, 0]]] as const) { const panes = side.filter((p) => p.out === out); b.as(MAT.wall); pierced(b, z0, z1, f, eave, panes.map(holeOf), 0.8, at, inward, true); for (const p of panes) windowIn(b, glass, p, at, inward); }
        // under the dock: the house's foot, with the lift's opening
        b.as(MAT.concrete); pierced(b, x0, x1, f, 0, [[LIFT.x0, LIFT.x1, f, -SLAB]], 0.02, (a, y, d) => [a, y, back - d], [0, 0, 1], false); b.as(MAT.rubber, '#222222'); for (const x of [12.2, 23.8]) b.box(x - 0.25, x + 0.25, -1, -0.2, back, back + 0.25);
        // the gable, and the roof with its skylights, on steel trusses
        b.as(MAT.wall); for (const s of [0, 1]) { const e = s ? x1 : x0; b.quad([[x0, f, z1], [x1, f, z1], [x1, eave, z1], [x0, eave, z1]], [0, 0, -1]); const g = [b.point([e, eave, z1], [0, 0, -1]), b.point([mid, eave, z1], [0, 0, -1]), b.point([mid, ridge, z1], [0, 0, -1])] as const; if (s) b.tri(g[0], g[1], g[2]); else b.tri(g[1], g[0], g[2]); if (s) break; }
        const L = Math.hypot(mid - x0, ridge - eave); for (const s of [-1, 1]) {
            const at = (a: number, y: number, d: number): P => [mid + s * (mid - x0) * (1 - y / L), eave + ((ridge - eave) * y) / L + d, a], holes: Hole[] = []; for (let z = 29; z < 136; z += 16) holes.push([z, z + 8, 13, 19]);
            b.as(MAT.ceiling); const n: P = [(-s * (ridge - eave)) / L, -(mid - x0) / L, 0]; pierced(b, z0, z1, 0, L, holes, 0.25, at, n, true); for (const h of holes) { b.as(MAT.steel, '#dfe0d6', 0.01); for (let i = 1; i < 6; i++) { const z = h[0] + (8 * i) / 6, p = at(z, 13, 0.05), q = at(z, 19, 0.05); b.pipe([p, q], 0.04, 4, false); } glass.as(MAT.glass).quad([at(h[0], 13, 0.3), at(h[1], 13, 0.3), at(h[1], 19, 0.3), at(h[0], 19, 0.3)], n); }
        }
        for (let z = 37; z < 138; z += 16) { b.as(MAT.steel, '#39535c'); const y = eave - 0.3, n = 10; b.pipe([[x0, y, z], [x1, y, z]], 0.13, 6); for (const s of [-1, 1]) b.pipe([[mid + s * (mid - x0), eave, z], [mid, ridge - 0.2, z]], 0.13, 6); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, h = eave + (ridge - eave - 0.2) * (1 - Math.abs(x - mid) / (mid - x0)); b.pipe([[x, y, z], [x, h, z]], 0.07, 5, false); const x2 = x + ((x1 - x0) / n) * (x < mid ? 1 : -1); if (Math.abs(x - mid) > 1) b.pipe([[x, y, z], [x2, eave + (ridge - eave - 0.2) * (1 - Math.abs(x2 - mid) / (mid - x0)), z]], 0.05, 5, false); } }
        for (let r = 0; r < 3; r++) for (let z = 27; z < 139; z += 6) { const x = 27.5 + (r - 1) * 18.5; b.as(MAT.steel, '#2f3b40', 0.3); b.pipe([[x, 7.6, z], [x, 8.6, z]], 0.03, 5, false); b.pipe([[x, 7.5, z], [x, 7.75, z]], 0.16, 10); b.pipe([[x, 7.2, z], [x, 7.55, z]], 0.42, 14, false); b.as(MAT.glow, '#ffd596', r + 1); b.pipe([[x, 7.18, z], [x, 7.24, z]], 0.36, 14); }
    }
    // the lift at the far end: a yellow frame round its opening, a cage before the dark, and a light in it
    { const b = rooms[4]!, u = LOWLIFT, f = WING.floor; b.as(MAT.steel, '#e8b02a'); b.box(u.x0 - 0.35, u.x1 + 0.35, f + 4.5, f + 4.9, u.z0 - 0.12, u.z0 + 0.1); for (const x of [u.x0 - 0.35, u.x1]) b.box(x, x + 0.35, f, f + 4.5, u.z0 - 0.12, u.z0 + 0.1); b.as(MAT.glow, '#54ff7a'); b.box(u.x0 - 0.3, u.x1 + 0.3, f + 5.0, f + 5.08, u.z0 - 0.1, u.z0 - 0.02); b.as(MAT.glow, '#fff0cf', 1); b.box(u.x0 + 1, u.x1 - 1, f + 4.3, f + 4.38, u.z1 - 0.5, u.z1 - 0.35); }
    for (const [i, b] of putThings().entries()) if (!b.empty) rooms[i]!.add(b, new Matrix4());
    roof.as(MAT.wall).quad([[-X - 1, ROOF, -Z - 1], [X + 1, ROOF, -Z - 1], [X + 1, ROOF, Z + 1], [-X - 1, ROOF, Z + 1]], [0, 1, 0]); const made = rooms.map((b) => b.done()); return { rooms: made, glass: glass.done(), shade: [...made, roof.done()] };
}

/** How much light each spot of each floor keeps beside what stands on it: a small picture, softened. The storeys lie over one another in its upper half, the wing in its lower. */
export function floorShade(l: Level): { w: number; h: number; data: Uint8Array<ArrayBuffer> } {
    const w = 512, h = 1024; let a = new Float32Array(w * h).fill(1);
    const fill = (x0: number, x1: number, v0: number, v1: number, k: number) => { for (let j = Math.max(0, Math.floor(v0)); j < Math.min(h, v1); j++) for (let i = Math.max(0, Math.floor(x0)); i < Math.min(w, x1); i++) a[j * w + i] = Math.min(a[j * w + i]!, k); }, X1 = (x: number) => ((x + 60) / 120) * w;
    for (const b of l.blocks) { const z = (b.z0 + b.z1) / 2; if (b.x1 - b.x0 > 60 || b.top - b.base < 0.25) continue; const wing = z > Z, pl = wing ? 4 : Math.round(b.base / T), low = wing ? WING.floor : pl * T; if (pl < 0 || pl > 4 || Math.abs(b.base - low) > 0.3) continue; const V = (q: number) => (wing ? ((q - 21) / 124) * 0.5 : 0.5 + (pl + (Math.max(-20.9, Math.min(20.9, q)) + 21) / 42) * 0.125) * h; fill(X1(b.x0), X1(b.x1), V(b.z0), V(b.z1), 0.12); }
    for (const [dx, dy, r] of [[1, 0, 3], [0, 1, 2], [1, 0, 2], [0, 1, 2]] as const) { const o = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[Math.min(h - 1, Math.max(0, j + dy * k)) * w + Math.min(w - 1, Math.max(0, i + dx * k))]!; o[j * w + i] = s / (2 * r + 1); } a = o; }
    return { w, h, data: Uint8Array.from(a, (v) => Math.round(v * 255)) };
}
