// The pixels of the ground's procedural, tileable detail textures (textures.ts). Pure: they are made in a worker.
//
// detail (1024², period DETAIL_PERIOD metres): one luminance pattern per channel, mean ~0.5,
//   R asphalt (aggregate + fine noise), G concrete slabs 0.4 m with joints,
//   B gravel (pebbles), A grass (blades + clumps).
// macro (256², tileable smooth noise): R fbm tone, G blobs (patching), B second fbm.
// clouds (256², for the sky's dome, sky/dome.ts): R where a cloud is, in heaps, G smooth noise, B the curls at its edge.

export const DETAIL_PERIOD = 4; // metres covered by one repeat of the detail texture
export const SLAB = 0.4;        // concrete slab size in metres (10 per period)
export const DETAIL_SIZE = 1024, MACRO_SIZE = 256, CLOUD_SIZE = 256;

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

/** 1024², RGBA: takes a few hundred milliseconds on a tablet (textures.worker.ts). */
export function detailPixels(): Uint8Array<ArrayBuffer> {
    const S = DETAIL_SIZE;
    const asphalt = new Float32Array(S * S), paving = new Float32Array(S * S), gravel = new Float32Array(S * S), grass = new Float32Array(S * S);
    const r = rng(1234);
    const slabPx = S / (DETAIL_PERIOD / SLAB);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S, i = y * S + x;
        // asphalt: fine aggregate noise over soft mottling
        asphalt[i] = 0.5 + (r() - 0.5) * 0.16 + (fbm(u, v, 24, 3, 3) - 0.5) * 0.14;
        // concrete slabs with dark joints, a slight per-slab tone and fine noise
        const sx = Math.floor(x / slabPx), sy = Math.floor(y / slabPx);
        const lx = x - sx * slabPx, ly = y - sy * slabPx;
        const edge = Math.min(lx, ly, slabPx - 1 - lx, slabPx - 1 - ly);
        const tone = (hash(sx, sy, 9) - 0.5) * 0.12;
        let p = 0.53 + tone + (r() - 0.5) * 0.08 + (fbm(u, v, 32, 2, 5) - 0.5) * 0.1;
        if (edge < 2) p = 0.22 + edge * 0.05; else if (edge < 4) p -= 0.05;
        paving[i] = p;
        // gravel: grainy base
        gravel[i] = 0.47 + (r() - 0.5) * 0.22 + (fbm(u, v, 40, 2, 7) - 0.5) * 0.12;
        // grass: streaky blades over clumps
        const blades = vnoise(u * 3, v * 0.6, 160, 11) - 0.5;
        grass[i] = 0.5 + blades * 0.22 + (r() - 0.5) * 0.12 + (fbm(u, v, 8, 4, 13) - 0.5) * 0.28;
    }
    // aggregate stones in asphalt (light and dark), pebbles in gravel, flowers/dry bits in grass
    dots(asphalt, S, 9000, 1, 2.6, () => (r() < 0.6 ? 0.14 : -0.12), r);
    dots(gravel, S, 7000, 2, 6, () => (r() - 0.45) * 0.45, r);
    dots(grass, S, 2500, 1.5, 4, () => (r() < 0.5 ? -0.18 : 0.14), r);
    // a few thin cracks in the asphalt
    for (let c = 0; c < 6; c++) {
        let x = r() * S, y = r() * S, a = r() * 6.28;
        for (let k = 0; k < 260; k++) {
            a += (r() - 0.5) * 0.6; x += Math.cos(a); y += Math.sin(a);
            const i = ((Math.floor(y) % S + S) % S) * S + ((Math.floor(x) % S + S) % S);
            asphalt[i] -= 0.22;
        }
    }
    const data = new Uint8Array(S * S * 4);
    const b = (f: number) => Math.max(0, Math.min(255, Math.round(f * 255)));
    for (let i = 0; i < S * S; i++) {
        data[i * 4] = b(asphalt[i]); data[i * 4 + 1] = b(paving[i]); data[i * 4 + 2] = b(gravel[i]); data[i * 4 + 3] = b(grass[i]);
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
