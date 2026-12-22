// The mountain's shape: one grid of heights, made here from noise, worn by water and smoothed by snow,
// always the same. The snow one rides (sim.ts), the snow that is drawn (view/ground.ts) and the server,
// the day others ride here too, all read the same smooth surface through these numbers: a cubic
// B-spline over the grid, which has no edges anywhere. Pure (runs in terrain.worker.ts).
//
// x to the east, z down the mountain (the top is at 0,0), y up; metres.
import { clamp, fbm, mix, noise, ridged, smooth, stream } from './noise.ts';

export const N = 1280, CELL = 2;
/** The heights are whole numbers of these (m), so the file of them (mountain.ts) is the very same mountain. */
export const STEP = 0.002;
/** The grid's corner. */
export const X0 = -1280, Z0 = -320;
export type Field = { h: Float32Array; /** groomed 0..1 */ piste: Float32Array };

/** The mountain's side in broad strokes: height by z. */
const PROFILE: [number, number][] = [[-320, 640], [-200, 760], [-90, 858], [-20, 899], [14, 900], [40, 893], [110, 855], [220, 787], [340, 716], [470, 645], [600, 578], [750, 508], [900, 446], [1080, 372], [1260, 303], [1450, 238], [1640, 184], [1830, 144], [2020, 118], [2260, 104]];
function profile(z: number): number {
    let i = 1;
    while (i < PROFILE.length - 1 && PROFILE[i]![0] < z) i++;
    const [z0, y0] = PROFILE[i - 1]!, [z1, y1] = PROFILE[i]!;
    return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
}
/** The same without corners. */
const flow = (z: number) => (profile(z - 36) + 2 * profile(z - 18) + 2 * profile(z) + 2 * profile(z + 18) + profile(z + 36)) / 8;

/** The groomed run's middle: from the hut at the top, winding down to the foot. */
export function pisteX(z: number): number {
    const k = smooth(30, 260, z);
    return 26 * smooth(10, 60, z) + k * (120 * noise(z / 330, 3.3, 77) + 46 * noise(z / 150, 9.1, 78));
}
export const PISTE_HALF = 15;
/** East of it through the forest, narrower, groomed too; and west of it down a ravine, as the snow fell. */
export const forestX = (z: number) => pisteX(z) + smooth(330, 880, z) * (1 - smooth(1480, 1985, z)) * (285 + 55 * noise(z / 210, 1.7, 79));
export const ravineX = (z: number) => pisteX(z) - smooth(230, 780, z) * (1 - smooth(1400, 1930, z)) * (300 + 45 * noise(z / 190, 5.2, 80));
/** Far out to the west, an open side where the snow lies deep, by its middle every 36 m (found as the easiest way
 *  down there); at its foot it leads back to the piste. */
const SLIDE = [-574, -574, -585, -607, -622, -622, -618, -614, -618, -627, -629, -626, -628, -629, -624, -613, -598, -589, -584, -567, -550, -541, -529, -494, -429, -365, -315, -281, -250, -207, -155, -113, -74, -24, 4, 20];
export function slideX(z: number): number {
    const u = clamp((z - 616) / 36, 1, SLIDE.length - 2.001), i = u | 0, t = u - i, a = SLIDE[i - 1]!, b = SLIDE[i]!, c = SLIDE[i + 1]!, d = SLIDE[i + 2] ?? c;
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
export type Run = { name: string; x: (z: number) => number; z0: number; z1: number; half: number; groomed: boolean; /** a hollow between banks */ round?: boolean };
export const RUNS: Run[] = [
    { name: 'Toppisten', x: pisteX, z0: 26, z1: 2060, half: PISTE_HALF, groomed: true },
    { name: 'Gemsleden', x: forestX, z0: 330, z1: 1985, half: 10, groomed: true },
    { name: 'Edelweissravinen', x: ravineX, z0: 260, z1: 1900, half: 9, groomed: false, round: true },
    { name: 'Lavinsidan', x: slideX, z0: 640, z1: 1838, half: 16, groomed: false },
];
/** How far a point is from a run's middle (m, near enough). */
export function offRun(r: Run, x: number, z: number): number {
    const s = (r.x(z + 3) - r.x(z - 3)) / 6;
    return Math.abs(x - r.x(z)) / Math.sqrt(1 + s * s);
}
/** OakValley Ski resort, the village at the foot: its square's middle, on level ground. */
export const TOWN = { x: pisteX(2080), z: 2080, y: 112 };
/** Vattentornet, half way down beside the piste (it doesn't stand on a mountain, but here it does). */
export const TOWER_AT = { x: pisteX(1150) + 47, z: 1150 };
/** Where one starts: on the flat top. */
export const START = { x: 0, z: 10 };

/** The height before water and snow. */
function rough(x: number, z: number): number {
    // bend the coordinates a little, so nothing runs straight
    const wx = x + 60 * noise(x / 260, z / 260, 11), wz = z + 60 * noise(x / 260, z / 260, 12);
    let y = flow(z + 26 * noise(x / 300, z / 420, 14));
    const ax = Math.sqrt(x * x + 6400) - 80;
    // the summit stands alone: its sides fall away, less and less further down
    const top = 1 - smooth(120, 620, z);
    y -= top * 0.36 * ax;
    // lower down, two shoulders hold the wide bowl
    y += (1 - top) * 85 * smooth(330, 900, ax);
    // spurs and gullies down the side, stronger further from the middle and higher up
    const high = 0.45 + 0.55 * (1 - smooth(900, 1900, z)), wide = 0.42 + 0.58 * smooth(60, 420, ax);
    const near = smooth(14, 150, Math.hypot(x, z - 10));
    y += (ridged(wx / 430, wz / 760, 21, 4) - 0.52) * 135 * high * wide * near;
    y += fbm(wx / 165, wz / 190, 31, 3) * 26 * near * (0.6 + 0.4 * high);
    // rollers and hollows to play in
    y += noise(wx / 46, wz / 34, 41) * 2.3 * near + noise(wx / 19, wz / 16, 42) * 0.55 * near;
    // bands of cliff: the height drawn into steps where the mask says so
    const band = smooth(0.16, 0.36, noise(wx / 230, wz / 200, 51)) * near * (1 - smooth(1150, 1500, z)) * smooth(18, 60, Math.min(offRun(RUNS[1]!, x, z), offRun(RUNS[2]!, x, z)));
    if (band > 0) {
        const step = 46, q = (y + 26 * noise(wx / 120, wz / 120, 52)) / step, f = q - Math.floor(q);
        // most of a step is gentler than the slope, the last part is the cliff
        const g = f < 0.78 ? f * 0.7 : 0.546 + (f - 0.78) * 2.0636;
        y += (g - f) * step * band;
        y += band * 1.6 * fbm(wx / 12, wz / 12, 53, 2);
    }
    // the flat top
    return mix(900, y, smooth(9, 30, Math.hypot(x * 0.8, z - 12)));
}

/** Water running down it: carves the gullies, leaves fans below. `drops` runs. */
function erode(h: Float32Array, drops: number) {
    const rnd = stream(5), n = N;
    for (let d = 0; d < drops; d++) {
        let x = 2 + rnd() * (n - 5), z = 2 + rnd() * (n - 5), dx = 0, dz = 0, v = 1, water = 1, load = 0;
        for (let s = 0; s < 42; s++) {
            const xi = x | 0, zi = z | 0, fx = x - xi, fz = z - zi, i = zi * n + xi;
            const a = h[i]!, b = h[i + 1]!, c = h[i + n]!, e = h[i + n + 1]!;
            const gx = (b - a) * (1 - fz) + (e - c) * fz, gz = (c - a) * (1 - fx) + (e - b) * fx;
            const y = a * (1 - fx) * (1 - fz) + b * fx * (1 - fz) + c * (1 - fx) * fz + e * fx * fz;
            dx = dx * 0.25 - gx * 0.75; dz = dz * 0.25 - gz * 0.75;
            const l = Math.hypot(dx, dz);
            if (l < 1e-5) break;
            dx /= l; dz /= l; x += dx; z += dz;
            if (x < 2 || z < 2 || x > n - 4 || z > n - 4) break;
            const xj = x | 0, zj = z | 0, gx2 = x - xj, gz2 = z - zj, j = zj * n + xj;
            const y2 = h[j]! * (1 - gx2) * (1 - gz2) + h[j + 1]! * gx2 * (1 - gz2) + h[j + n]! * (1 - gx2) * gz2 + h[j + n + 1]! * gx2 * gz2;
            const dy = y2 - y, can = Math.max(-dy, 0.02) * v * water * 1.6;
            if (load > can || dy > 0) {
                const put = dy > 0 ? Math.min(dy, load) : (load - can) * 0.25;
                load -= put;
                h[i] = a + put * (1 - fx) * (1 - fz); h[i + 1] = b + put * fx * (1 - fz); h[i + n] = c + put * (1 - fx) * fz; h[i + n + 1] = e + put * fx * fz;
            } else {
                const take = Math.min((can - load) * 0.22, -dy) * 0.5;
                load += take;
                // from a small patch round it, so it carves a hollow and not a slit
                for (let q = -1; q <= 2; q++) for (let p = -1; p <= 2; p++) h[i + q * n + p]! -= take * (p === 0 || p === 1 ? 0.35 : 0.15) * (q === 0 || q === 1 ? 0.35 : 0.15);
            }
            v = Math.min(3, Math.sqrt(Math.max(0, v * v - dy * 0.6))); water *= 0.975;
        }
    }
}

/** The mean over (2r+1)² cells, `passes` times. */
export function blur(src: Float32Array, r: number, passes: number): Float32Array {
    let a = src.slice(), b = new Float32Array(src.length);
    const w = 1 / (2 * r + 1);
    for (let p = 0; p < passes; p++) {
        for (let dir = 0; dir < 2; dir++) {
            // along rows, and turned: twice gives both ways
            for (let j = 0; j < N; j++) {
                let s = 0;
                for (let i = -r; i <= r; i++) s += a[j * N + clamp(i, 0, N - 1)]!;
                for (let i = 0; i < N; i++) {
                    b[i * N + j] = s * w;
                    s += a[j * N + Math.min(N - 1, i + r + 1)]! - a[j * N + Math.max(0, i - r)]!;
                }
            }
            const t = a; a = b; b = t;
        }
    }
    return a;
}

/** How much deeper than its bed the ravine's round bottom lies, down the mountain. */
const hollow = (r: Run, z: number) => (!r.round ? 0 : 9 * smooth(430, 640, z) * (1 - smooth(1500, 1750, z)));
/** The height along a run's middle: even, and always downhill, by the way one rides (a run that goes
 *  slantwise is longer than the hill is) and with the ravine's bottom coming up again counted in; steeper where the snow is loose and holds one back. */
function bedOf(r: Run, wide: Float32Array): Float32Array {
    let a = new Float32Array(N);
    for (let j = 0; j < N; j++) { const u = clamp((r.x(Z0 + j * CELL) - X0) / CELL, 0, N - 1.001), i = u | 0; a[j] = wide[j * N + i]! + (wide[j * N + i + 1]! - wide[j * N + i]!) * (u - i); }
    const even = (w: number) => { const b = new Float32Array(N); for (let j = 0; j < N; j++) { let s = 0; for (let q = -w; q <= w; q++) s += a[clamp(j + q, 0, N - 1)]!; b[j] = s / (2 * w + 1); } a = b; };
    even(14); even(8);
    const from = Math.round((r.z0 - Z0) / CELL), to = Math.round((r.z1 - Z0) / CELL);
    for (let j = from + 1; j <= to; j++) { const z = Z0 + j * CELL; a[j] = Math.min(a[j]!, a[j - 1]! - (r.groomed ? 0.11 : 0.145) * Math.hypot(CELL, r.x(z) - r.x(z - CELL)) + hollow(r, z) - hollow(r, z - CELL)); }
    even(6);
    return a;
}

/** The whole mountain (about a second or two: in a worker). */
export function makeField(drops = 130000): Field {
    let h: Float32Array = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = rough(X0 + i * CELL, Z0 + j * CELL);
    erode(h, drops);
    // snow lies smooth where it can lie, and is blown off what is steep
    const soft = blur(h, 2, 2);
    const piste = new Float32Array(N * N), wide = blur(h, 7, 3), out = new Float32Array(N * N);
    const beds = RUNS.map((r) => (r === RUNS[0] ? null : bedOf(r, wide)));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, x = X0 + i * CELL, z = Z0 + j * CELL;
        const gx = (soft[j * N + Math.min(N - 1, i + 1)]! - soft[j * N + Math.max(0, i - 1)]!) / (2 * CELL);
        const gz = (soft[Math.min(N - 1, j + 1) * N + i]! - soft[Math.max(0, j - 1) * N + i]!) / (2 * CELL);
        const steep = Math.hypot(gx, gz);
        let y = mix(soft[k]!, h[k]!, smooth(0.8, 1.25, steep));
        let on = z > 26 ? (1 - smooth(PISTE_HALF - 3, PISTE_HALF + 2, Math.abs(x - pisteX(z)))) * (1 - smooth(2050, 2100, z)) : 0;
        let bed = z > 20 ? (1 - smooth(PISTE_HALF, PISTE_HALF + 26, Math.abs(x - pisteX(z)))) * smooth(20, 70, z) : 0, own = 0, floor = 0;
        for (const r of RUNS) {
            const line = beds[RUNS.indexOf(r)];
            if (!line || z < r.z0 || z > r.z1) continue;
            const s = (r.x(z + 3) - r.x(z - 3)) / 6, dx = x - r.x(z), d = Math.abs(dx) / Math.sqrt(1 + s * s);
            if (d > 60) continue;
            const ends = smooth(r.z0, r.z0 + 50, z) * (1 - smooth(r.z1 - 50, r.z1, z));
            // level across, by the height of the run's middle straight beside one
            const q = clamp((z + (s * dx) / (1 + s * s) - Z0) / CELL, 0, N - 1.001), m = q | 0;
            const was = floor, had = own; floor = line[m]! + (line[m + 1]! - line[m]!) * (q - m);
            if (r.x === slideX) { own = (1 - smooth(r.half, r.half + 40, d)) * ends; const k = own * own + had * had; floor = k > 0 ? (floor * own * own + was * had * had) / k : was; own = Math.max(own, had); } // (where it comes to another run, the one goes over into the other)
            else if (r.groomed) { on = Math.max(on, (1 - smooth(r.half - 2, r.half + 2, d)) * ends); own = (1 - smooth(r.half, r.half + 24, d)) * ends; }
            // the ravine: a round bottom between banks one can ride up and turn on
            else { floor -= hollow(r, z) * (1 - smooth(4, 32, d)); own = (1 - smooth(16, 52, d)) * ends; }
        }
        y = mix(mix(y, wide[k]!, bed), floor, own * (1 - bed));
        // the square, and where the tower stands
        const sq = (1 - smooth(105, 165, Math.abs(x - TOWN.x))) * smooth(1995, 2045, z) * (1 - smooth(2195, 2232, z));
        if (sq > 0) { y = mix(y, TOWN.y, sq); on = Math.max(on, (1 - smooth(62, 70, Math.abs(x - TOWN.x))) * smooth(2030, 2050, z) * (1 - smooth(2160, 2175, z))); }
        const td = Math.hypot(x - TOWER_AT.x, z - TOWER_AT.z);
        if (td < 30) y = mix(y, wide[Math.round((TOWER_AT.z - Z0) / CELL) * N + Math.round((TOWER_AT.x - X0) / CELL)]!, 1 - smooth(11, 30, td));
        out[k] = y; piste[k] = on;
    }
    h = out; for (let k = 0; k < N * N; k++) { h[k] = Math.round(h[k]! / STEP) * STEP; piste[k] = Math.round(piste[k]! * 255) / 255; }
    return { h, piste };
}

const W = [0, 0, 0, 0], V = [0, 0, 0, 0], DW = [0, 0, 0, 0], DV = [0, 0, 0, 0];
function weights(t: number, w: number[], d: number[]) {
    const u = 1 - t, t2 = t * t;
    w[0] = (u * u * u) / 6; w[1] = (3 * t2 * t - 6 * t2 + 4) / 6; w[2] = (-3 * t2 * t + 3 * t2 + 3 * t + 1) / 6; w[3] = (t2 * t) / 6;
    d[0] = (-u * u) / 2; d[1] = (3 * t2 - 4 * t) / 2; d[2] = (-3 * t2 + 2 * t + 1) / 2; d[3] = t2 / 2;
}
/** The snow's height at a point and how it leans there: out = [y, dy/dx, dy/dz]. The shader in
 *  view/ground.ts works out the same surface. */
export function surface(h: Float32Array, x: number, z: number, out: number[]): number[] {
    const u = clamp((x - X0) / CELL, 1, N - 3.001), v = clamp((z - Z0) / CELL, 1, N - 3.001);
    const i = u | 0, j = v | 0;
    weights(u - i, W, DW); weights(v - j, V, DV);
    let y = 0, gx = 0, gz = 0;
    for (let q = 0; q < 4; q++) {
        const r = (j + q - 1) * N + i - 1;
        let s = 0, t = 0;
        for (let p = 0; p < 4; p++) { const c = h[r + p]!; s += c * W[p]!; t += c * DW[p]!; }
        y += s * V[q]!; gx += t * V[q]!; gz += s * DV[q]!;
    }
    out[0] = y; out[1] = gx / CELL; out[2] = gz / CELL;
    return out;
}
const TMP = [0, 0, 0];
export const heightAt = (h: Float32Array, x: number, z: number) => surface(h, x, z, TMP)[0]!;
/** A grid's value between its points (what isn't ridden on: the piste's mask). */
export function between(g: Float32Array, x: number, z: number): number {
    const u = clamp((x - X0) / CELL, 0, N - 1.001), v = clamp((z - Z0) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * N + i;
    return (g[k]! * (1 - fx) + g[k + 1]! * fx) * (1 - fz) + (g[k + N]! * (1 - fx) + g[k + N + 1]! * fx) * fz;
}

/** The mountains round about (never ridden), as high as the field at its edge. */
export function farHeight(h: Float32Array, x: number, z: number): number {
    const x1 = X0 + (N - 4) * CELL, z1 = Z0 + (N - 4) * CELL;
    const cx = clamp(x, X0 + 8, x1), cz = clamp(z, Z0 + 8, z1), d = Math.hypot(x - cx, z - cz);
    const edge = heightAt(h, cx, cz);
    if (d === 0) return edge;
    const wx = x + 500 * noise(x / 2600, z / 2600, 91), wz = z + 500 * noise(x / 2600, z / 2600, 92);
    // a long valley runs across below the mountain, ranges stand beyond it and behind
    const valley = Math.exp(-(((z - 3300) / 1100) ** 2));
    const r = ridged(wx / 3300, wz / 3300, 95, 6);
    const y = 90 + (r - 0.18) * 1750 * (1 - 0.88 * valley) + 60 * fbm(x / 420, z / 420, 97, 3);
    return mix(edge, Math.max(60 + 14 * noise(x / 600, z / 600, 98), y), smooth(0, 900, d));
}
