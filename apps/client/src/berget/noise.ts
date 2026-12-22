// Steady noise for the mountain: made of whole-number hashes and sums only (no sin), so every browser
// makes the same mountain. Pure.

/** A whole number for a corner of the noise's grid. */
export function hash2(x: number, z: number, seed: number): number {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}
/** 0..1 for a corner. */
export const rand2 = (x: number, z: number, seed: number) => hash2(x, z, seed) / 4294967296;

// eight directions, unit long
const D = Math.SQRT1_2, GX = [1, D, 0, -D, -1, -D, 0, D], GZ = [0, D, 1, D, 0, -D, -1, -D];
/** Gradient noise, about -1..1, wavelength 1. */
export function noise(x: number, z: number, seed: number): number {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = hash2(xi, zi, seed) & 7, b = hash2(xi + 1, zi, seed) & 7, c = hash2(xi, zi + 1, seed) & 7, d = hash2(xi + 1, zi + 1, seed) & 7;
    const na = GX[a]! * fx + GZ[a]! * fz, nb = GX[b]! * (fx - 1) + GZ[b]! * fz;
    const nc = GX[c]! * fx + GZ[c]! * (fz - 1), nd = GX[d]! * (fx - 1) + GZ[d]! * (fz - 1);
    return (na + (nb - na) * u + (nc - na) * v + (na - nb - nc + nd) * u * v) * 1.45;
}
/** Several octaves of it. */
export function fbm(x: number, z: number, seed: number, octaves: number): number {
    let a = 0.5, s = 0, f = 1;
    for (let i = 0; i < octaves; i++) { s += a * noise(x * f, z * f, seed + i); a *= 0.5; f *= 2.03; }
    return s;
}
/** Ridges: sharp crests, wide hollows, 0..1. */
export function ridged(x: number, z: number, seed: number, octaves: number): number {
    let a = 0.55, s = 0, f = 1, w = 1;
    for (let i = 0; i < octaves; i++) {
        const n = 1 - Math.abs(noise(x * f, z * f, seed + i)), r = n * n * w;
        s += a * r; w = Math.min(1, r * 1.6); a *= 0.48; f *= 2.07;
    }
    return s;
}
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A steady stream of random numbers. */
export function stream(seed: number): () => number {
    let i = 0;
    return () => rand2(i++, 7, seed);
}
