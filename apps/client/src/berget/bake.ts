// What the drawing needs of the mountain, worked out once beside the game (terrain.worker.ts): how the
// snow leans, where the sun is hidden (by ridges and by trees), how open the sky is; and the small
// repeating pictures of grain and wind that the snow and the rock are drawn with. Pure.
import { fbm, hash2 } from './noise.ts';
import { HOUSES, inHouse, makeWorld, TRACK_Z, TRAIN } from './features.ts';
import { blur, CELL, farHeight, heightAt, makeField, N, TOWER_AT, type Field } from './terrain.ts';

/** Towards the sun: a morning, ahead and to the left of one's way down. */
export const SUN: [number, number, number] = (() => { const x = 0.86, y = 0.40, z = 0.30, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; })();
export const FAR_N = 224, GRAIN = 512;

export type Baked = {
    field: Field;
    /** per point: normal x, normal z, sun 0..1, open sky 0..1, as half floats */
    lie: Uint16Array;
    /** per point: groomed, loose (wind-packed 0 .. deep 1), 0, 0 */
    kind: Uint8Array;
    /** the ranges round about: positions and normals of a FAR_N grid, and its triangles */
    far: { pos: Float32Array; nor: Float32Array; idx: Uint32Array };
    /** repeating: a height's slopes (soft bumps in rg, wind ripples in ba), and heights with white noise */
    bumps: Uint8Array; grain: Uint8Array;
};

const F = new Float32Array(1), I = new Int32Array(F.buffer);
/** A number as a half float. */
export function half(v: number): number {
    F[0] = v;
    const b = I[0]!, s = (b >> 16) & 0x8000, e = ((b >> 23) & 0xff) - 112, m = b & 0x7fffff;
    if (e <= 0) return e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) >> 13);
    return e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13);
}

/** Noise over w × h cells that repeats every `p` of them; its corners are worked out once. */
function tile(w: number, h: number, p: number, seed: number): (x: number, y: number) => number {
    const W = w + 2, c = new Float64Array(W * (h + 2)); for (let j = 0; j < h + 2; j++) for (let i = 0; i < W; i++) c[j * W + i] = hash2(i % p, j % p, seed) / 4294967296;
    return (x, y) => {
        const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), k = yi * W + xi, a = c[k]!, b = c[k + 1]!, d = c[k + W]!, e = c[k + W + 1]!;
        return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
    };
}

export function pictures(): { bumps: Uint8Array; grain: Uint8Array } {
    const n = GRAIN, soft = new Float32Array(n * n), wind = new Float32Array(n * n), octaves = [4, 8, 16, 32, 64, 128, 256].map((p, o) => tile(p, p, p, 200 + o));
    const bend1 = tile(6, 6, 6, 300), bend2 = tile(15, 15, 15, 301), broken = tile(9, 20, 9 * 20, 302), fine = tile(40, 120, 40 * 120, 303);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = i / n, y = j / n;
        let s = 0, a = 0.5, p = 4;
        for (let o = 0; o < 7; o++) { s += a * octaves[o]!(x * p, y * p); p *= 2; a *= 0.52; }
        soft[j * n + i] = s;
        // ripples: crests across the wind, bent and broken, steeper on the lee side
        const bend = 0.10 * bend1(x * 6, y * 6) + 0.045 * bend2(x * 15, y * 15);
        const q = (y + bend) * 13, f = q - Math.floor(q), crest = f < 0.7 ? f / 0.7 : (1 - f) / 0.3;
        wind[j * n + i] = crest * crest * (3 - 2 * crest) * (0.25 + 0.75 * broken(x * 9, y * 20)) * 0.5 + 0.35 * fine(x * 40, y * 120) * 0.4;
    }
    const bumps = new Uint8Array(n * n * 4), grain = new Uint8Array(n * n * 4), w = (i: number) => (i + n) % n, b8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = (j * n + i) * 4, d = (g: Float32Array, s: number, o: number) => {
            bumps[k + o] = b8((g[j * n + w(i + 1)]! - g[j * n + w(i - 1)]!) * s); bumps[k + o + 1] = b8((g[w(j + 1) * n + i]! - g[w(j - 1) * n + i]!) * s);
        };
        d(soft, 9, 0); d(wind, 3.2, 2);
        grain[k] = Math.min(255, soft[j * n + i]! * 255); grain[k + 1] = Math.min(255, wind[j * n + i]! * 255);
        grain[k + 2] = hash2(i, j, 400) >>> 24; grain[k + 3] = hash2(i, j, 401) >>> 24;
    }
    return { bumps, grain };
}

function lie(field: Field): { lie: Uint16Array; kind: Uint8Array } {
    const { h, piste } = field, w = makeWorld(field), out = new Uint16Array(N * N * 4), kind = new Uint8Array(N * N * 4);
    // what throws shade: the snow, with the trees and rocks standing on it
    const tall = h.slice();
    const X = -1280, Z = -320;
    for (const t of w.trees) {
        const H = [11, 7.5, 3.2][t.kind]! * t.size, i = Math.round((t.x - X) / CELL), j = Math.round((t.z - Z) / CELL);
        if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue;
        const k = j * N + i;
        tall[k] = Math.max(tall[k]!, h[k]! + H * 0.9);
        for (const o of [-1, 1, -N, N]) tall[k + o] = Math.max(tall[k + o]!, h[k + o]! + H * 0.2);
    }
    for (const r of w.rocks) { const k = Math.round((r.z - Z) / CELL) * N + Math.round((r.x - X) / CELL); if (tall[k] !== undefined) tall[k] = Math.max(tall[k]!, h[k]! + r.size * 0.9); }
    // the tower, the houses, the train
    const block = (x0: number, x1: number, z0: number, z1: number, H: number) => { for (let j = Math.ceil((z0 - Z) / CELL); j <= (z1 - Z) / CELL; j++) for (let i = Math.ceil((x0 - X) / CELL); i <= (x1 - X) / CELL; i++) { const k = j * N + i; tall[k] = Math.max(tall[k]!, h[k]! + H); } };
    block(TOWER_AT.x - 6, TOWER_AT.x + 6, TOWER_AT.z - 6, TOWER_AT.z + 6, 49);
    for (const q of HOUSES) { const R = Math.hypot(q.len, q.wid) / 2; for (let j = Math.ceil((q.z - R - Z) / CELL); j <= (q.z + R - Z) / CELL; j++) for (let i = Math.ceil((q.x - R - X) / CELL); i <= (q.x + R - X) / CELL; i++) if (inHouse(q, X + i * CELL, Z + j * CELL)) { const k = j * N + i; tall[k] = Math.max(tall[k]!, h[k]! + q.top); } }
    block(TRAIN.x0, TRAIN.x0 + TRAIN.cars * TRAIN.len, TRACK_Z - TRAIN.half, TRACK_Z + TRAIN.half, 4);
    const wide = blur(h, 9, 2), close = blur(h, 2, 2);
    const flat = Math.hypot(SUN[0], SUN[2]), dx = SUN[0] / flat, dz = SUN[2] / flat, up = SUN[1] / flat;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, l = h[j * N + Math.max(0, i - 1)]!, r = h[j * N + Math.min(N - 1, i + 1)]!, a = h[Math.max(0, j - 1) * N + i]!, b = h[Math.min(N - 1, j + 1) * N + i]!;
        const gx = (r - l) / (2 * CELL), gz = (b - a) / (2 * CELL), q = 1 / Math.hypot(1, gx, gz);
        let sun = 1;
        for (let s = 3.2, y0 = h[k]! + 0.5; s < 1100; s *= 1.17) {
            const x = i + (dx * s) / CELL, z = j + (dz * s) / CELL;
            if (x < 0 || z < 0 || x > N - 2 || z > N - 2) break;
            const xi = x | 0, zi = z | 0, fx = x - xi, fz = z - zi, m = zi * N + xi;
            const t = (tall[m]! * (1 - fx) + tall[m + 1]! * fx) * (1 - fz) + (tall[m + N]! * (1 - fx) + tall[m + N + 1]! * fx) * fz;
            const c = ((y0 + up * s - t) / s) * 26 + 0.5; // half the sun's (widened) disc
            if (c < sun) { sun = c; if (c <= 0) { sun = 0; break; } }
        }
        // hollows see less of the sky
        const open = 1 - Math.max(0, Math.min(0.62, (wide[k]! - h[k]!) * 0.045 + (close[k]! - h[k]!) * 0.5));
        const o = k * 4;
        out[o] = half(-gx * q); out[o + 1] = half(-gz * q); out[o + 2] = half(sun * sun * (3 - 2 * sun)); out[o + 3] = half(Math.min(1, open));
        kind[o] = Math.round(piste[k]! * 255);
        // the wind packs the crests and fills the hollows
        kind[o + 1] = Math.max(0, Math.min(255, 130 + (wide[k]! - h[k]!) * 26 + 70 * fbm(i / 40, j / 40, 88, 2)));
    }
    return { lie: out, kind };
}

/** The ranges: a grid that is fine near the mountain and wide far off, without the part one rides on. */
const R = 15000, IN = 1264, T = 24.5 / 111.5, MID = -320 + (N * CELL) / 2; // a line of the grid runs just along the mountain's own edge
const at = (i: number) => { const t = (i / (FAR_N - 1)) * 2 - 1, a = Math.abs(t); return Math.sign(t) * (a < T + 1e-6 ? (a / T) * IN : IN + (R - IN) * ((a - T) / (1 - T)) ** 2.1); };
/** Its places and triangles, still flat. */
export function bareRanges(): Baked['far'] {
    const n = FAR_N, pos = new Float32Array(n * n * 3), idx: number[] = [], deep = (a: number) => Math.abs(at(a)) < IN - 30, x = Array.from({ length: n }, (_, i) => at(i)), d = x.map((_, i) => deep(i));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const v = j * n + i; pos[v * 3] = x[i]!; pos[v * 3 + 2] = MID + x[j]!;
        if (i < n - 1 && j < n - 1 && !(d[i] && d[i + 1] && d[j] && d[j + 1])) idx.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
    }
    return { pos, nor: new Float32Array(n * n * 3), idx: new Uint32Array(idx) };
}
/** Their heights, and how they lean (the normals' x and z). */
export function fillRanges(far: Baked['far'], y: Float32Array, nx: Float32Array, nz: Float32Array) {
    for (let v = 0; v < y.length; v++) { far.pos[v * 3 + 1] = y[v]!; far.nor[v * 3] = nx[v]!; far.nor[v * 3 + 1] = Math.sqrt(Math.max(0, 1 - nx[v]! * nx[v]! - nz[v]! * nz[v]!)); far.nor[v * 3 + 2] = nz[v]!; }
}
function ranges(h: Float32Array): Baked['far'] {
    const far = bareRanges(), m = FAR_N * FAR_N, Y = new Float32Array(m), nx = new Float32Array(m), nz = new Float32Array(m), e = 12;
    for (let v = 0; v < m; v++) {
        const x = far.pos[v * 3]!, z = far.pos[v * 3 + 2]!, inside = Math.abs(x) < IN - 1 && Math.abs(z - MID) < IN - 1;
        Y[v] = inside ? heightAt(h, x, z) - 25 : farHeight(h, x, z);
        const gx = (farHeight(h, x + e, z) - farHeight(h, x - e, z)) / (2 * e), gz = (farHeight(h, x, z + e) - farHeight(h, x, z - e)) / (2 * e), q = 1 / Math.hypot(1, gx, gz);
        nx[v] = -gx * q; nz[v] = -gz * q;
    }
    fillRanges(far, Y, nx, nz); return far;
}

export function bake(say: (part: number) => void = () => {}): Baked {
    const field = makeField(); say(0.5);
    const l = lie(field); say(0.85);
    const far = ranges(field.h); say(0.93);
    return { field, ...l, far, ...pictures() };
}
