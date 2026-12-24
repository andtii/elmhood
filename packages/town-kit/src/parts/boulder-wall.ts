// A wall of boulders along a country road, as they were cleared off the field: low, broad and tight, two rows at its foot and one on top
// of them, no stone like the next, moss on top, grass at its foot, running out in a few loose ones at its ends. As seen by the roads
// round Eneryda, Pjätteryd, Göteryd and Virestad (2026-12-23, #891). (A churchyard's wall is laid:
// `stoneWall` in churchyard.ts.) Every stone goes by its place alone.
import { Color } from 'three';
import { frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { type Yard, placeChance, spot } from '../yard.ts';
import type { UV } from './lathe.ts';

const STONE = ['#8d8a80', '#7d7b73', '#999488', '#86847b', '#74736d', '#a19b8d'].map((c) => new Color(c)), MOSS = ['#66723f', '#74794c', '#5b673b'].map((c) => new Color(c)), GRASS = ['#6f8440', '#849050', '#5f7639'].map((c) => new Color(c));
/** Those out in a field, where sun and rain get at them from all sides: paler, with grey-green lichen; and what lies between them. */
export const PALE = ['#abad9b', '#9da08e', '#b6b6a5', '#a4a893', '#969a8b', '#bdbcab'].map((c) => new Color(c)), EARTH = new Color('#6e6b5e');
/** Those that have lain long in a wood: most of them overgrown. */
export const MOSSY = ['#7f8d45', '#939d55', '#87857a', '#75736a', '#98958a', '#8a9450', '#7b796e'].map((c) => new Color(c));
/** How many corners a boulder has round it. */
const ROUND = 4;

/** One of its stones, of 10 triangles and not solid by itself (one that stands alone is yard.ts' `boulder`, rounder and seven times as dear), its middle at (x, y, z): `l` long along `angle`, `w` broad and `h` high, `k` which of the many it is; `hid`: the way it leans on others, whose faces nobody sees. */
function heapStone(m: MeshBuilder, x: number, y: number, z: number, l: number, w: number, h: number, angle: number, k: number, hid?: UV, tones: readonly Color[] = STONE) {
    const c = Math.cos(angle), s = Math.sin(angle), r = (n: number) => placeChance(x, z, k * 40 + n), stone = tones[Math.floor(r(0) * tones.length)]!, moss = r(1) < (hid ? 0.35 : 0.8) ? MOSS[Math.floor(r(2) * MOSS.length)]! : stone;
    const from = m.triangles;
    // a ring at its widest, a smaller one over it, turned, and its top, which leans
    const ring = (n: number, out: number, up: number, turn: number) => Array.from({ length: ROUND }, (_, i): [number, number, number] => {
        const v0 = r(n + i), v1 = (v0 * 7.3) % 1, v2 = (v0 * 31.7) % 1, a = ((i + turn + 0.5 * (v0 - 0.5)) / ROUND) * Math.PI * 2, q = out * (0.92 + 0.28 * v1), u = Math.cos(a) * q * l / 2, v = Math.sin(a) * q * w / 2;
        return [x + u * c - v * s, y + (up + 0.24 * (v2 - 0.5)) * h, z + u * s + v * c];
    });
    const low = ring(3, 1, -0.3, 0), high = ring(18, 0.84, 0.36, 0.5), away = (p: readonly number[]): [number, number, number] => [p[0]! - x, 0.1, p[2]! - z];
    for (let i = 0; i < ROUND; i++) {
        const j = (i + 1) % ROUND, o = away(high[i]!);
        if (hid && o[0] * hid[0] + o[2] * hid[1] > 0.62 * Math.hypot(o[0], o[2])) continue;
        m.tri(low[i]!, low[j]!, high[i]!, stone, o);
        m.tri(low[j]!, high[j]!, high[i]!, stone, away(low[j]!));
    }
    for (let i = 1; i + 1 < ROUND; i++) m.tri(high[0]!, high[i]!, high[i + 1]!, stone, [0, 1, 0]);
    // lit as the round thing it is, and the moss comes in from its shoulders up
    m.round(from, [x, y - h * (tones === PALE ? 0.7 : 0.25), z]);
    if (moss !== stone) for (let v = from * 9; v < m.pos.length; v += 3) {
        const t = Math.max(0, Math.min(1, ((m.pos[v + 1]! - y) / h - 0.12) / 0.3));
        m.col[v] = stone.r + (moss.r - stone.r) * t; m.col[v + 1] = stone.g + (moss.g - stone.g) * t; m.col[v + 2] = stone.b + (moss.b - stone.b) * t;
    }
}

/** The tufts of grass at a stone's foot: `out` the way they look. */
const tuft = (b: Yard, x: number, z: number, angle: number, out: UV) => {
    const r = (n: number) => placeChance(x, z, 90 + n), y = b.y(x, z), c = Math.cos(angle) * 0.2, s = Math.sin(angle) * 0.2;
    if (r(1) >= 0.75) return;
    const from = b.m.triangles;
    b.m.tri([x - c, y - 0.03, z - s], [x + c, y - 0.03, z + s], [x + c * (r(2) * 2 - 1), y + 0.12 + 0.16 * r(3), z + s * (r(2) * 2 - 1)], GRASS[Math.floor(r(4) * GRASS.length)]!, [out[0], 0.6, out[1]]);
    b.m.round(from, [x, y - 9, z]);   // (lit as the ground is)
};

/** The same stones in a heap, as they lie out in a field: `r` m out from its middle and `h` high. */
export function boulderHeap(b: Yard, x: number, z: number, r: number, h: number, tones: readonly Color[] = PALE) {
    // what is between them, dark: small stones and earth, or one would see the grass through the heap
    const at = (i: number, out: number, up: number): [number, number, number] => { const a = (i / 8) * 2 * Math.PI, px = x + out * Math.cos(a), pz = z + out * Math.sin(a); return [px, b.y(px, pz) + up, pz]; };
    for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * 2 * Math.PI, n: [number, number, number] = [Math.cos(a), 0.8, Math.sin(a)];
        b.m.quad(at(i, r * 0.88, -0.05), at(i + 1, r * 0.88, -0.05), at(i + 1, r * 0.5, h * 0.66), at(i, r * 0.5, h * 0.66), EARTH, n);
        b.m.tri(at(i, r * 0.5, h * 0.66), at(i + 1, r * 0.5, h * 0.66), [x, b.y(x, z) + h * 0.8, z], EARTH, [0, 1, 0]);
    }
    // rings of them, each a little in on the one under it, and one on top
    const small = tones === MOSSY ? 0.62 : 1;   // (in the wood they are smaller than those a plough goes round)
    const rings = Math.max(2, Math.round(r / 0.62 / small));
    for (let n = 0; n < rings; n++) {
        const t = n / rings, out = r * (1 - t) - 0.3 * small, size = (0.95 - 0.2 * t) * small, many = Math.max(1, Math.round((2 * Math.PI * out) / (size * 0.86)));
        for (let i = 0; i < many; i++) {
            const q = (k: number) => placeChance(x + n * 7.7, z + i * 3.1, k), a = ((i + 0.5 * (n % 2) + 0.35 * (q(1) - 0.5)) / many) * 2 * Math.PI, o = many === 1 ? 0 : out * (0.92 + 0.18 * q(2)), l = size * (0.72 + 0.7 * q(3) * q(3) + 0.15 * q(4));
            const px = x + o * Math.cos(a), pz = z + o * Math.sin(a), high = l * (0.6 + 0.2 * q(5));
            heapStone(b.m, px, b.y(px, pz) + (h - 0.35) * Math.sin((t * Math.PI) / 2) + high * 0.2, pz, l * 1.12, l * (0.85 + 0.3 * q(6)), high, a + Math.PI / 2 + (q(7) - 0.5), n + 3, n < rings - 1 ? [-Math.cos(a), -Math.sin(a)] : undefined, tones);
        }
    }
    if (tones !== MOSSY) for (let i = 0, many = Math.round(r * 7); i < many; i++) { const a = (i / many) * 2 * Math.PI, o = r * (1.02 + 0.12 * placeChance(x + i, z, 1)); tuft(b, x + o * Math.cos(a), z + o * Math.sin(a), a + Math.PI / 2, [Math.cos(a), Math.sin(a)]); }
    const f = spot(b, x, z, 0), low = h * 0.55, s = r * 0.62;
    frameBox(b.solid, f, -r * 0.88, r * 0.88, -s, s, -0.6, low, STONE[0]!);
    frameBox(b.solid, f, -s, s, -r * 0.88, r * 0.88, -0.6, low, STONE[0]!);
    frameBox(b.solid, f, -r * 0.5, r * 0.5, -r * 0.5, r * 0.5, low, h * 0.95, STONE[0]!);
}

/** The wall along world points, some `h` high and `w` broad. Leave its openings out: a wall for each stretch between them. It runs out at its
 *  ends, but not at one that goes on (`from`: its first point, `to`: its last). */
export function boulderWall(b: Yard, pts: readonly UV[], { from = false, to = false, h = 0.8, w = 1, tones = STONE }: { from?: boolean; to?: boolean; h?: number; w?: number; tones?: readonly Color[] } = {}) {
    const at: number[] = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const whole = at[at.length - 1]!;
    /** The place `d` metres along and `v` to its left, and the way there. */
    const place = (d: number, v: number) => {
        let i = 1;
        while (i < pts.length - 1 && at[i]! < d) i++;
        const p = pts[i - 1]!, q = pts[i]!, l = at[i]! - at[i - 1]! || 1, t = (d - at[i - 1]!) / l, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
        return { x: p[0] + (q[0] - p[0]) * t - dz * v, z: p[1] + (q[1] - p[1]) * t + dx * v, angle: Math.atan2(dz, dx) };
    };
    /** How much of it is left there, 0..1: it runs out over its last metres. */
    const full = (d: number) => Math.min(1, 0.25 + Math.min(from ? 9 : d, to ? 9 : whole - d) / 3.2);
    const row = (v: number, up: number, size: number, k: number) => {
        for (let d = 0.2 * k; d < whole;) {
            const o = place(d, 0), r = (n: number) => placeChance(o.x, o.z, k * 11 + n), f = full(d), l = size * (0.62 + 0.85 * r(1) * r(1) + 0.15 * r(2));
            const p = place(Math.min(whole, d + l / 2), v * (0.75 + 0.5 * r(3)) * (1.25 - 0.25 * f)), high = Math.min(h * 0.72, l * (0.6 + 0.2 * r(4)));
            // (one on top lies where the two under it leave it, and not everywhere)
            if (up ? f > 0.8 && r(5) < 0.86 : r(5) < 0.35 + f) heapStone(b.m, p.x, b.y(p.x, p.z) + up * (0.85 + 0.3 * r(6)) + high * 0.2, p.z, l * 1.08, l * (0.75 + 0.3 * r(7)), high, p.angle + (r(8) - 0.5) * 0.9, k, v ? [Math.sin(p.angle) * v, -Math.cos(p.angle) * v] : undefined, tones);
            d += l * (up ? 1.05 : 0.93);
        }
    };
    row(-w * 0.25, 0, w * 0.62, 1); row(w * 0.25, 0, w * 0.62, 2); row(0, h * 0.5, w * 0.56, 3);
    if (tones !== MOSSY) for (const v of [-1, 1]) for (let d = 0.3; d < whole; d += 0.8) {   // (no grass under the trees)
        const o = place(d, v * w * (0.5 + 0.12 * placeChance(d, v, 1)));
        tuft(b, o.x, o.z, o.angle, [-Math.sin(o.angle) * v, Math.cos(o.angle) * v]);
    }
    // what is solid: a box every few metres, as high as one stumbles on
    const n = Math.max(1, Math.round(whole / 4)), l = whole / n;
    for (let i = 0; i < n; i++) { const o = place((i + 0.5) * l, 0), f = spot(b, o.x, o.z, o.angle); frameBox(b.solid, f, -l / 2, l / 2, -w * 0.42, w * 0.42, -0.6, h * 0.85, STONE[0]!); }
}
