// The furniture works' goods as large as houses (level.ts: GIANT, RULES): a bentwood chair, a round-edged table, and the
// folding rules one rides up on. The sofa is made of the level's own blocks.
import { GIANT, MAT, RULES, WING, heightOn } from '../level.ts';
import type { Build, P } from './build.ts';
import { KIND } from './glsl.ts';

/** A slab with its corners rounded, `h` its half breadths. */
function slab(b: Build, x: number, z: number, hx: number, hz: number, y0: number, y1: number, round: number) {
    const way: [number, number][] = []; for (let c = 0; c < 4; c++) for (let i = 0; i <= 6; i++) { const a = (c + i / 6) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1; way.push([x + sx * (hx - round) + Math.cos(a) * round, z + sz * (hz - round) + Math.sin(a) * round]); }
    const n = way.length, top = b.point([x, y1, z], [0, 1, 0], 1, x, z), low = b.point([x, y0, z], [0, -1, 0], 0.5, x, z), T = way.map(([p, q]) => b.point([p, y1, q], [0, 1, 0], 1, p, q)), L = way.map(([p, q]) => b.point([p, y0, q], [0, -1, 0], 0.5, p, q));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, [ax, az] = way[i]!, [cx, cz] = way[j]!; b.tri(top, T[j]!, T[i]!); b.tri(low, L[i]!, L[j]!); const d = Math.hypot(cx - ax, cz - az); if (d > 1e-3) b.quad([[ax, y0, az], [cx, y0, cz], [cx, y1, cz], [ax, y1, az]], [(cz - az) / d, 0, -(cx - ax) / d]); }
}
export function putGiants(b: Build) {
    const W = WING.floor;
    { // the chair: its back towards +z, across the way
        const { x, z, half: h, seat, thick, back } = GIANT.chair, e = h - 0.25, arc = (w: number, up: number, y: number, lean: number): P[] => Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI, v = Math.sin(t) * up; return [x + Math.cos(t) * w, y + v, z + e + lean * (v + y - seat) * 0.12] as const; });
        b.as(MAT.timber, '#a8713a'); slab(b, x, z, h, h, seat - thick, seat - 0.02, 0.9); b.as(MAT.timber, '#d9b27a'); slab(b, x, z, h - 0.45, h - 0.45, seat - 0.05, seat, 0.7); b.as(MAT.timber, '#a8713a');
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.pipe([[x + sx * (e - 0.15), seat - thick, z + sz * (e - 0.15)], [x + sx * e, W + 2, z + sz * e], [x + sx * (e + 0.12), W, z + sz * (e + 0.12)]], 0.22, 14);
        const ring: P[] = Array.from({ length: 33 }, (_, i) => { const t = (i / 32) * Math.PI * 2; return [x + Math.cos(t) * (e - 0.1), W + 2.9, z + Math.sin(t) * (e - 0.1)] as const; }); b.pipe(ring, 0.12, 10, false);
        b.pipe([[x + h - 0.2, seat - 0.3, z + e], ...arc(h - 0.2, back * 0.42, seat + back * 0.58, 1), [x - h + 0.2, seat - 0.3, z + e]], 0.19, 14); b.pipe([[x + 1.65, seat - 0.3, z + e], ...arc(1.65, back * 0.3, seat + back * 0.45, 1), [x - 1.65, seat - 0.3, z + e]], 0.13, 12);
    }
    { const { x0, x1, z0, z1, top, thick } = GIANT.table, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; b.as(MAT.timber, '#8a5a30'); slab(b, cx, cz, (x1 - x0) / 2, (z1 - z0) / 2, top - thick, top, 0.5); for (const x of [x0 + 0.6, x1 - 0.6]) for (const z of [z0 + 0.6, z1 - 0.6]) { b.pipe([[x, top - thick, z], [x, W, z]], 0.24, 14); for (const y of [0.3, 1.5]) b.pipe([[x, W + y, z], [x, W + y + 0.12, z]], 0.31, 14); } b.box(x0 + 0.5, x1 - 0.5, top - thick - 0.35, top - thick, z0 + 0.5, z0 + 0.7); b.box(x0 + 0.5, x1 - 0.5, top - thick - 0.35, top - thick, z1 - 0.7, z1 - 0.5); }
    // the marks on the rules: a long one each metre, short ones between
    b.as(KIND.smooth, '#1b1b1e', 0.1); for (const r of RULES) for (let i = 1; i < (r.z1 - r.z0) * 2; i++) { const z = r.z0 + i * 0.5, w = i % 2 ? 0.45 : 0.95, d = 0.035, y0 = heightOn(r, r.x0, z - d) + 0.012, y1 = heightOn(r, r.x0, z + d) + 0.012; b.quad([[r.x0 + 0.04, y0, z - d], [r.x0 + w, y0, z - d], [r.x0 + w, y1, z + d], [r.x0 + 0.04, y1, z + d]], [0, 1, 0]); }
}
