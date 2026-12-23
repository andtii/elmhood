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
/** How many corners a boulder has round it. */
const ROUND = 4;

/** One of its stones, of 10 triangles and not solid by itself (one that stands alone is yard.ts' `boulder`, rounder and seven times as dear), its middle at (x, y, z): `l` long along `angle`, `w` broad and `h` high, `k` which of the many it is; `hid`: the way it leans on others, whose faces nobody sees. */
function heapStone(m: MeshBuilder, x: number, y: number, z: number, l: number, w: number, h: number, angle: number, k: number, hid?: UV) {
    const c = Math.cos(angle), s = Math.sin(angle), r = (n: number) => placeChance(x, z, k * 40 + n), stone = STONE[Math.floor(r(0) * STONE.length)]!, moss = r(1) < (hid ? 0.35 : 0.8) ? MOSS[Math.floor(r(2) * MOSS.length)]! : stone;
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
    m.round(from, [x, y - h * 0.25, z]);
    if (moss !== stone) for (let v = from * 9; v < m.pos.length; v += 3) {
        const t = Math.max(0, Math.min(1, ((m.pos[v + 1]! - y) / h - 0.12) / 0.3));
        m.col[v] = stone.r + (moss.r - stone.r) * t; m.col[v + 1] = stone.g + (moss.g - stone.g) * t; m.col[v + 2] = stone.b + (moss.b - stone.b) * t;
    }
}

/** The wall along world points, some `h` high and `w` broad. Leave its openings out: a wall for each stretch between them. It runs out at its
 *  ends, but not at one that goes on (`from`: its first point, `to`: its last). */
export function boulderWall(b: Yard, pts: readonly UV[], { from = false, to = false, h = 0.8, w = 1 } = {}) {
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
            if (up ? f > 0.8 && r(5) < 0.86 : r(5) < 0.35 + f) heapStone(b.m, p.x, b.y(p.x, p.z) + up * (0.85 + 0.3 * r(6)) + high * 0.2, p.z, l * 1.08, l * (0.75 + 0.3 * r(7)), high, p.angle + (r(8) - 0.5) * 0.9, k, v ? [Math.sin(p.angle) * v, -Math.cos(p.angle) * v] : undefined);
            d += l * (up ? 1.05 : 0.93);
        }
    };
    row(-w * 0.25, 0, w * 0.62, 1); row(w * 0.25, 0, w * 0.62, 2); row(0, h * 0.5, w * 0.56, 3);
    for (const v of [-1, 1]) for (let d = 0.3; d < whole; d += 0.8) {
        const o = place(d, v * w * (0.5 + 0.12 * placeChance(d, v, 1))), r = (n: number) => placeChance(o.x, o.z, 90 + n), y = b.y(o.x, o.z), c = Math.cos(o.angle) * 0.2, s = Math.sin(o.angle) * 0.2, out: [number, number, number] = [-Math.sin(o.angle) * v, 0.6, Math.cos(o.angle) * v];
        if (r(1) >= 0.75) continue;
        const from = b.m.triangles;
        b.m.tri([o.x - c, y - 0.03, o.z - s], [o.x + c, y - 0.03, o.z + s], [o.x + c * (r(2) * 2 - 1), y + 0.12 + 0.16 * r(3), o.z + s * (r(2) * 2 - 1)], GRASS[Math.floor(r(4) * GRASS.length)]!, out);
        b.m.round(from, [o.x, y - 9, o.z]);   // (lit as the ground is)
    }
    // what is solid: a box every few metres, as high as one stumbles on
    const n = Math.max(1, Math.round(whole / 4)), l = whole / n;
    for (let i = 0; i < n; i++) { const o = place((i + 0.5) * l, 0), f = spot(b, o.x, o.z, o.angle); frameBox(b.solid, f, -l / 2, l / 2, -w * 0.42, w * 0.42, -0.6, h * 0.85, STONE[0]!); }
}
