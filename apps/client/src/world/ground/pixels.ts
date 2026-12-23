// The pixels of the ground's procedural, tileable detail textures (textures.ts). Pure: they are made in a worker.
//
// detail (1024², period DETAIL_PERIOD metres): one luminance pattern per channel, mean ~0.5,
//   R asphalt (aggregate + fine noise), G concrete slabs 0.4 m with joints,
//   B gravel (small stones side by side in sand), A grass (blades + clumps).
// ballast (512², period BALLAST_PERIOD metres): a railway's crushed stone, lit, in colour.
// macro (256², tileable smooth noise): R fbm tone, G blobs (patching), B second fbm.
// clouds (256², for the sky's dome, sky/dome.ts): R where a cloud is, in heaps, G smooth noise, B the curls at its edge.

export const DETAIL_PERIOD = 4; // metres covered by one repeat of the detail texture
export const SLAB = 0.4;        // concrete slab size in metres (10 per period)
export const DETAIL_SIZE = 1024, MACRO_SIZE = 256, CLOUD_SIZE = 256, BALLAST_SIZE = 512, SNOW_SIZE = 256;
/** Stones across the ballast's picture, and how wide one is (m). */
const STONES = 32, STONE = 0.058;
export const BALLAST_PERIOD = STONES * STONE;

function rng(seed: number) {
    let s = seed >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const hash = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Tileable value noise: lattice of `cells` cells across a unit square, wraps at 1. */
function vnoise(u: number, v: number, cells: number, seed: number) {
    const x = u * cells, y = v * cells;
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const w = (a: number) => ((a % cells) + cells) % cells;
    const a = hash(w(i), w(j), seed), b = hash(w(i + 1), w(j), seed), c = hash(w(i), w(j + 1), seed), d = hash(w(i + 1), w(j + 1), seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(u: number, v: number, cells: number, oct: number, seed: number) {
    let s = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < oct; o++) { s += vnoise(u, v, cells << o, seed + o * 17) * amp; tot += amp; amp *= 0.5; }
    return s / tot;
}

/** Stamps soft-edged dots into one channel of a float buffer (wrapping). */
function dots(buf: Float32Array, S: number, count: number, rMin: number, rMax: number, val: () => number, r: () => number) {
    for (let k = 0; k < count; k++) {
        const cx = r() * S, cy = r() * S, rad = rMin + r() * (rMax - rMin), dv = val();
        const R = Math.ceil(rad);
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
            const d = Math.hypot(x, y) / rad;
            if (d > 1) continue;
            const px = (((Math.floor(cx) + x) % S) + S) % S, py = (((Math.floor(cy) + y) % S) + S) % S;
            buf[py * S + px] += dv * (1 - d * d);
        }
    }
}

/** Gravel: small stones side by side, a few larger ones pressed down among them, each of its own tone, lit from one side and dark at its foot on the other (wrapping). */
function pebbles(buf: Float32Array, S: number, r: () => number) {
    const wrap = (n: number) => ((n % S) + S) % S;
    for (const [count, rMin, rMax] of [[46000, 1.3, 2.6], [5200, 2.6, 4.2], [420, 4.2, 6.5]] as const) for (let k = 0; k < count; k++) {
        const cx = r() * S, cy = r() * S, rad = rMin + r() * (rMax - rMin), long = 0.65 + r() * 0.35, turn = r() * 3.1416, c = Math.cos(turn), s = Math.sin(turn), R = Math.ceil(rad) + 1;
        const tone = 0.55 + (r() - 0.5) * 0.26 + (r() < 0.05 ? 0.12 : 0);
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
            const a = (x * c + y * s) / rad, b = (y * c - x * s) / (rad * long), d = Math.hypot(a, b), i = wrap(Math.floor(cy) + y) * S + wrap(Math.floor(cx) + x);
            if (d < 1) buf[i] = tone + 0.13 * (0.8 * y - 0.6 * x) / rad * d;
            else if (0.8 * y - 0.6 * x < 0 && d < 1 + 1.2 / rad) buf[i] = buf[i]! * 0.8;
        }
    }
}

/** Blades of grass, 3..7 cm long and a few mm wide, in tufts that lean each their own way: dark at the root, light at the tip (wrapping). */
function blades(buf: Float32Array, S: number, count: number, r: () => number) {
    for (let k = 0; k < count;) {
        const cx = r() * S, cy = r() * S, lean = r() * 6.283, tone = 0.08 + r() * 0.13;
        for (let j = 0, n = 5 + Math.floor(r() * 7); j < n; j++, k++) {
            const a = lean + (r() - 0.5) * 2.4, len = 8 + r() * 11, light = tone + (r() - 0.5) * 0.14, dx = Math.cos(a), dy = Math.sin(a);
            let x = cx + (r() - 0.5) * 30, y = cy + (r() - 0.5) * 30;
            for (let t = 0; t < len; t++, x += dx, y += dy) {
                const i = ((Math.floor(y) % S + S) % S) * S, x0 = (Math.floor(x) % S + S) % S, v = 0.3 + light * (0.5 + (2 * t) / len);
                // (two pixels wide; the uppermost blade is what one sees, not their sum, and the clumps under them)
                for (const p of [i + x0, i + (x0 + 1) % S]) buf[p] = buf[p]! * 0.4 + v * 0.6;
            }
        }
    }
}

/** Half a joint between two slabs, and how far in from it a slab's edge is worn round, in pixels (4 mm). */
const JOINT = 1.5, WORN = 3;
/** Concrete slabs in rows: each of its own grey, lying a little aslant, its edges worn round, a corner gone here and there; sand in the joints, dark where it
 *  has washed out. `grain`: 0..1, a pixel's own chance. */
function slabs(x: number, y: number, S: number, grain: number) {
    const n = DETAIL_PERIOD / SLAB, a = S / n, sx = Math.floor((x + 0.5) / a), sy = Math.floor((y + 0.5) / a), lx = x + 0.5 - sx * a, ly = y + 0.5 - sy * a, u = x / S, v = y / S;
    const own = (k: number) => hash(sx, sy, k), step = (lo: number, hi: number, t: number) => { const q = Math.max(0, Math.min(1, (t - lo) / (hi - lo))); return q * q * (3 - 2 * q); };
    // (lit from the upper left, as the ballast is)
    const left = Math.min(lx, ly), right = Math.min(a - lx, a - ly), edge = Math.min(left, right);
    const cloud = fbm(u, v, 28, 2, 5) - 0.5, aslant = ((own(21) - 0.5) * (lx / a - 0.5) + (own(22) - 0.5) * (ly / a - 0.5)) * 0.1;
    let p = 0.512 + (own(9) - 0.5) * 0.15 + (own(10) < 0.07 ? 0.05 : 0) + aslant + cloud * 0.13 + (grain - 0.5) * 0.09;
    p += (left < right ? 0.07 : -0.09) * (1 - step(JOINT, JOINT + WORN, edge));
    // a corner knocked off
    if (own(31) < 0.09) { const cx = own(32) < 0.5 ? lx : a - lx, cy = own(33) < 0.5 ? ly : a - ly; p -= 0.13 * (1 - step(5, 7.5, cx + cy * (0.7 + 0.6 * own(34)) + cloud * 6)); }
    if (edge > JOINT + 0.8) return p;
    const sand = 0.2 + 0.13 * step(0.2, 0.85, vnoise(u, v, 26, 41)) + (grain - 0.5) * 0.08;
    return sand + (p - sand) * step(JOINT - 0.8, JOINT + 0.8, edge);
}

/** 1024², RGBA: takes a few hundred milliseconds on a tablet (textures.worker.ts). */
export function detailPixels(): Uint8Array<ArrayBuffer> {
    const S = DETAIL_SIZE;
    const asphalt = new Float32Array(S * S), paving = new Float32Array(S * S), gravel = new Float32Array(S * S), grass = new Float32Array(S * S);
    const r = rng(1234);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S, i = y * S + x;
        // asphalt: fine aggregate noise over soft mottling (cracks: mends.ts, or the same one would lie every four metres)
        asphalt[i] = 0.5 + (r() - 0.5) * 0.18 + (fbm(u, v, 24, 3, 3) - 0.5) * 0.07;
        paving[i] = slabs(x, y, S, r());
        // gravel: the sand its stones lie in (they are put on it below)
        gravel[i] = 0.445 + (r() - 0.5) * 0.14;
        // grass: the dark between the blades, over clumps (the blades: below)
        grass[i] = 0.42 + (r() - 0.5) * 0.08 + (fbm(u, v, 8, 4, 13) - 0.5) * 0.3;
    }
    // aggregate stones in asphalt (light and dark), stones on the gravel, flowers/dry bits in grass
    dots(asphalt, S, 22000, 1, 2.6, () => (r() < 0.55 ? 0.19 : -0.17), r);
    dots(asphalt, S, 900, 2, 3.4, () => (r() < 0.75 ? 0.22 : -0.18), r);
    pebbles(gravel, S, rng(77));
    blades(grass, S, 130000, r);
    const data = new Uint8Array(S * S * 4);
    const b = (f: number) => Math.max(0, Math.min(255, Math.round(f * 255)));
    for (let i = 0; i < S * S; i++) {
        data[i * 4] = b(asphalt[i]); data[i * 4 + 1] = b(paving[i]); data[i * 4 + 2] = b(gravel[i]); data[i * 4 + 3] = b(grass[i]);
    }
    return data;
}

/** 512², RGBA: crushed stone 4..7 cm across, each piece with a facet that is lit and one that is not, its own grey or brown, some large ones on top
 *  of the small, dark on the side away from the light. (Worked out for each pixel of the ground it cost the graphics card half a millisecond.) */
export function ballastPixels(): Uint8Array<ArrayBuffer> {
    const S = BALLAST_SIZE, N = STONES, data = new Uint8Array(S * S * 4), at = rng(4711), own = Array.from({ length: N * N }, () => Array.from({ length: 6 }, at));
    const step = (lo: number, hi: number, x: number) => { const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const qx = ((x + 0.5) / S) * N, qy = ((y + 0.5) / S) * N, cx = Math.floor(qx), cy = Math.floor(qy);
        let a = 9, b = 9, ox = 0, oy = 0, stone = own[0]!;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const o = own[((cy + j + N) % N) * N + ((cx + i + N) % N)]!, dx = qx - cx - i - 0.12 - 0.76 * o[0]!, dy = qy - cy - j - 0.12 - 0.76 * o[1]!;
            const d = Math.max(Math.abs(dx) + 0.35 * Math.abs(dy), Math.abs(dy) + 0.25 * Math.abs(dx)) - 0.34 * o[2]!; // (straight edges: crushed, not worn round)
            if (d < a) { b = a; a = d; ox = dx; oy = dy; stone = o; } else b = Math.min(b, d);
        }
        const turn = 6.2832 * stone[3]!, side = step(0.15, -0.35, 0.8 * oy - 0.6 * ox);
        let lum = 0.34 + 0.22 * stone[4]! + 0.14 * step(-0.05, 0.05, ox * Math.cos(turn) + oy * Math.sin(turn));
        // its lower side goes down into shade, its upper one shows nearly to its edge
        lum *= 0.4 + 0.6 * step(0, 0.1 + 0.32 * side, b - a);
        const warm = stone[5]! > 0.6 ? [1.09, 0.99, 0.88] : [1, 1, 1];
        for (let c = 0; c < 3; c++) data[(y * S + x) * 4 + c] = Math.round(lum * warm[c]! * 255);
        data[(y * S + x) * 4 + 3] = 255;
    }
    return data;
}

/** 256², RGBA. */
export function macroPixels(): Uint8Array<ArrayBuffer> {
    const S = MACRO_SIZE;
    const data = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S, i = (y * S + x) * 4;
        data[i] = Math.round(fbm(u, v, 4, 5, 21) * 255);
        data[i + 1] = Math.round(fbm(u, v, 6, 3, 23) * 255);
        data[i + 2] = Math.round(fbm(u, v, 5, 4, 29) * 255);
        data[i + 3] = 255;
    }
    return data;
}

/** Heaps: how near the nearest of scattered points is, in `oct` sizes; round, with sharp folds between. Tileable, 0..1. */
function heaps(S: number, cells: number, oct: number, seed: number): Float32Array {
    const out = new Float32Array(S * S);
    let amp = 0.5, tot = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
        const n = cells << o, r = rng(seed + n), px = Float32Array.from({ length: n * n * 2 }, r);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
            const fx = x / S * n, fy = y / S * n, i = Math.floor(fx), j = Math.floor(fy);
            let best = 1;
            for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
                const c = (((j + b + n) % n) * n + ((i + a + n) % n)) * 2, dx = i + a + px[c]! - fx, dy = j + b + px[c + 1]! - fy;
                best = Math.min(best, dx * dx + dy * dy);
            }
            out[y * S + x] = out[y * S + x]! + amp * (1 - Math.sqrt(best));
        }
        tot += amp;
    }
    return out.map((v) => v / tot);
}
export function cloudPixels(): Uint8Array<ArrayBuffer> {
    const S = CLOUD_SIZE, data = new Uint8Array(S * S * 4), heap = heaps(S, 9, 3, 5), curls = heaps(S, 6, 4, 23);
    const at = (v: number) => Math.round(255 * Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 1.7)));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = y * S + x, u = x / S, v = y / S;
        data[i * 4] = at(fbm(u, v, 6, 4, 7) * 0.62 + (heap[i]! - 0.05) * 0.42);
        data[i * 4 + 1] = at(fbm(u, v, 6, 4, 91));
        data[i * 4 + 2] = at(curls[i]! - 0.08);
        data[i * 4 + 3] = 255;
    }
    return data;
}

/** Metres of drifts in the snow's picture; near by it is read once more, SNOW_FINE times as small: ripples and crystals. */
export const SNOW_PERIOD = 64, SNOW_FINE = 13.7;
/** What the tilts are kept as: 0.5 + tilt * this. */
export const SNOW_TILT = 1.5;
/** 256², RGBA: snow as the wind has laid it. How far the drifts lean east and south (r, g), how deep in a hollow it is (b), and in one of some
 *  thirty pixels a crystal (a). Farther off its mean is level snow without glitter. (Worked out for each pixel of the ground: ten sines, half a millisecond.) */
export function snowPixels(): Uint8Array<ArrayBuffer> {
    const S = SNOW_SIZE, T = 2 * Math.PI, data = new Uint8Array(S * S * 4), at = rng(2027), b = (f: number) => Math.max(0, Math.min(255, Math.round(f * 255)));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = T * (x + 0.5) / S, v = T * (y + 0.5) / S, i = (y * S + x) * 4;
        // two trains of waves, neither straight; whole turns, so that the picture meets itself
        const one = 5 * u + 3 * v + 1.8 * Math.sin(2 * v + 0.6 * Math.sin(2 * u)), two = 8 * v - 4 * u + 1.5 * Math.sin(3 * u);
        data[i] = b(0.5 + SNOW_TILT * (0.17 * 0.86 * Math.cos(one) - 0.13 * 0.4 * Math.cos(two)));
        data[i + 1] = b(0.5 + SNOW_TILT * (0.17 * 0.51 * Math.cos(one) + 0.13 * 0.92 * Math.cos(two)));
        data[i + 2] = b(0.5 - 0.3 * Math.sin(one) - 0.2 * Math.sin(two));
        data[i + 3] = at() < 1 / 30 ? 255 : 0;
    }
    return data;
}
