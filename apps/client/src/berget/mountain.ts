// The mountain as a file: worked out once when the client is built (vite.config.ts, mountainFile) and only
// unpacked where one plays, as working it out takes a phone or a tablet a minute. What can be worked out
// quickly from the heights is left out of it. Pure.
import { bareRanges, fillRanges, half, pictures, type Baked } from './bake.ts';
import { CELL, N, STEP } from './terrain.ts';

const VERSION = 1, NN = N * N;
/** Numbers near 0 often, of either sign, as small whole ones: the low bytes first, then the high. */
function halves(d: Int32Array): Uint8Array { const o = new Uint8Array(d.length * 2); for (let i = 0; i < d.length; i++) { const v = d[i]!, z = (v << 1) ^ (v >> 31); if (z > 65535) throw new Error('mountain: a step too high'); o[i] = z & 255; o[d.length + i] = z >> 8; } return o; }
const steps = (v: (i: number) => number, n: number) => { const o = new Uint8Array(n); let was = 0; for (let i = 0; i < n; i++) { const a = v(i); o[i] = a - was; was = a; } return o; };
const HALF1 = half(1), HALF_M = 1 / 1024;
/** 0..1 out of a half float (what `lie` holds of sun and sky). */
const whole = (b: number) => (b >= HALF1 ? 1 : b < 1024 ? 0 : (1 + (b & 1023) * HALF_M) * 2 ** ((b >> 10) - 15));

/** The parts, one after another, not yet squeezed (gzip does that). */
export function packMountain(b: Baked): Uint8Array {
    const h = b.field.h, d = new Int32Array(NN), q = new Int32Array(NN); for (let i = 0; i < NN; i++) q[i] = Math.round(h[i]! / STEP);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; d[k] = q[k]! - (i ? q[k - 1]! : j ? q[k - N]! : q[0]!) - (i && j ? q[k - N]! - q[k - N - 1]! : 0); }
    const f = b.far.pos.length / 3, y = new Int32Array(f); let was = 0; for (let i = 0; i < f; i++) { const v = Math.round(b.far.pos[i * 3 + 1]! * 20); y[i] = v - was; was = v; }
    const parts = [
        new Uint8Array(new Int32Array([VERSION, N, q[0]!, f]).buffer), halves(d), halves(y),
        steps((i) => Math.round(b.far.nor[i * 3]! * 127), f), steps((i) => Math.round(b.far.nor[i * 3 + 2]! * 127), f),
        steps((i) => Math.round(b.field.piste[i]! * 255), NN), steps((i) => Math.round(whole(b.lie[i * 4 + 2]!) * 255), NN),
        steps((i) => Math.round(whole(b.lie[i * 4 + 3]!) * 127), NN), steps((i) => b.kind[i * 4 + 1]! >> 2, NN),
    ];
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
}

export function unpackMountain(a: Uint8Array): Baked {
    const head = new Int32Array(a.slice(0, 16).buffer), f = head[3]!; let at = 16;
    if (head[0] !== VERSION || head[1] !== N) throw new Error('mountain: another kind of file');
    if (a.length !== 16 + NN * 6 + f * 4) throw new Error('mountain: cut short');
    const take = (n: number) => a.subarray(at, (at += n));
    // each height from the three before it
    const lo = take(NN), hi = take(NN), q = new Int32Array(NN), h = new Float32Array(NN);
    for (let j = 0, k = 0; j < N; j++) {
        let left = j ? q[k - N]! : head[2]!, up = left; if (j) up = 0;
        for (let i = 0; i < N; i++, k++) {
            const z = lo[k]! | (hi[k]! << 8), s = (z >>> 1) ^ -(z & 1), over = j ? q[k - N]! : 0;
            left = i ? left + s + (j ? over - up : 0) : left + s; up = over; q[k] = left; h[k] = left * STEP;
        }
    }
    const ylo = take(f), yhi = take(f), nx = take(f), nz = take(f), far = bareRanges(), y = new Float32Array(f), X = new Float32Array(f), Z = new Float32Array(f);
    for (let i = 0, v = 0, p = 0, r = 0; i < f; i++) { const z = ylo[i]! | (yhi[i]! << 8); v += (z >>> 1) ^ -(z & 1); p = (p + nx[i]!) & 255; r = (r + nz[i]!) & 255; y[i] = v / 20; X[i] = (p > 127 ? p - 256 : p) / 127; Z[i] = (r > 127 ? r - 256 : r) / 127; }
    fillRanges(far, y, X, Z);
    // how it lies: the lean from the heights, sun and sky from the file
    const on = take(NN), sun = take(NN), sky = take(NN), loose = take(NN), piste = new Float32Array(NN), lie = new Uint16Array(NN * 4), kind = new Uint8Array(NN * 4);
    const lean = new Uint16Array(4097), light = new Uint16Array(256), open = new Uint16Array(128), part = new Float32Array(256);
    for (let i = 0; i < 4097; i++) lean[i] = half((i - 2048) / 2048); for (let i = 0; i < 256; i++) { light[i] = half(i / 255); part[i] = i / 255; } for (let i = 0; i < 128; i++) open[i] = half(i / 127);
    for (let j = 0, k = 0, o = 0, p = 0, s = 0, t = 0, w = 0; j < N; j++) {
        const a0 = j ? -N : 0, b0 = j < N - 1 ? N : 0;
        for (let i = 0; i < N; i++, k++, o += 4) {
            const gx = (h[i < N - 1 ? k + 1 : k]! - h[i ? k - 1 : k]!) / (2 * CELL), gz = (h[k + b0]! - h[k + a0]!) / (2 * CELL), m = 2048 / Math.sqrt(1 + gx * gx + gz * gz);
            p = (p + on[k]!) & 255; s = (s + sun[k]!) & 255; t = (t + sky[k]!) & 255; w = (w + loose[k]!) & 255;
            lie[o] = lean[(2048.5 - gx * m) | 0]!; lie[o + 1] = lean[(2048.5 - gz * m) | 0]!; lie[o + 2] = light[s]!; lie[o + 3] = open[t]!;
            piste[k] = part[p]!; kind[o] = p; kind[o + 1] = (w << 2) | (w >> 4);
        }
    }
    return { field: { h, piste }, lie, kind, far, ...pictures() };
}
