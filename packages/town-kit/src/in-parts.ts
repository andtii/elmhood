// A large mesh in parts along a curve, so that only the stretch of it in view is drawn (the client's world/inView.ts): numbers only, without three.js, for the workers. Pure.

/** A mesh is cut into so many parts each way. */
export const N = 8;

/** Where each part of a mesh begins in its index (and where the last one ends), and the box round each: x, y, z at least and at most.
 *  Of a mesh in bands, each band's parts after the other's, and one box for a part in them all. */
export type Parts = { from: Uint32Array; low: Float32Array; high: Float32Array };

/** Which part along the curve the cell at (x, z) of N x N is: ALONG[x * N + z]. */
const ALONG = Uint8Array.from({ length: N * N }, (_, i) => {
    let x = Math.floor(i / N), z = i % N, d = 0;
    for (let s = N / 2; s > 0; s /= 2) {
        const rx = x & s ? 1 : 0, rz = z & s ? 1 : 0;
        d += s * s * ((3 * rx) ^ rz);
        if (!rz) { if (rx) { x = N - 1 - x; z = N - 1 - z; } [x, z] = [z, x]; }
    }
    return d;
});

/** Puts the triangles of an index (its first `upTo`, all of it unless said) in order by the part they lie in, those of a part as they came
 *  (a MeshBuilder's widest first); `p`: where the vertices are, x, y, z. `bands`: where in the index the second band begins, the third ...,
 *  each put in order by itself. Gives the parts. */
export function sortInParts(p: ArrayLike<number>, now: Uint16Array | Uint32Array, upTo = now.length, bands: readonly number[] = []): Parts {
    // (plain loops: tens of thousands of triangles a tile)
    const old = now.slice(0, upTo), n = upTo / 3;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
        const x = p[i]!, z = p[i + 2]!;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const kx = N / (x1 - x0 || 1) / 3, kz = N / (z1 - z0 || 1) / 3;
    const part = new Uint16Array(n), from = new Uint32Array((bands.length + 1) * N * N + 1), low = new Float32Array(N * N * 3).fill(Infinity), high = new Float32Array(N * N * 3).fill(-Infinity);
    for (let t = 0, band = 0; t < n; t++) {
        while (t * 3 >= bands[band]!) band++;
        const a = old[t * 3]! * 3, b = old[t * 3 + 1]! * 3, c = old[t * 3 + 2]! * 3;
        const x = Math.min(N - 1, Math.floor((p[a]! + p[b]! + p[c]! - 3 * x0) * kx)), z = Math.min(N - 1, Math.floor((p[a + 2]! + p[b + 2]! + p[c + 2]! - 3 * z0) * kz));
        const k = ALONG[x * N + z]!;
        part[t] = band * N * N + k;
        from[part[t]! + 1]! += 3;
        for (let i = 0; i < 3; i++) {
            const u = p[a + i]!, v = p[b + i]!, w = p[c + i]!, o = k * 3 + i;
            low[o] = Math.min(low[o]!, u, v, w);
            high[o] = Math.max(high[o]!, u, v, w);
        }
    }
    for (let k = 1; k < from.length; k++) from[k]! += from[k - 1]!;
    const next = from.slice();
    for (let t = 0; t < n; t++) {
        const o = next[part[t]!]!;
        next[part[t]!] = o + 3;
        now[o] = old[t * 3]!; now[o + 1] = old[t * 3 + 1]!; now[o + 2] = old[t * 3 + 2]!;
    }
    return { from, low, high };
}
