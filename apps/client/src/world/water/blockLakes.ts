// The lakes of one far block, as the pipeline (tools/pipeline/src/build-lakes.ts) and the client both label
// them, so the client finds each one's level in town/lakes.gen.json by name. Pure.
//
// A lake is water by the lake rule (isLake: water with water round it, not a stream) that has a core at least
// CORE m from land (so wider than 2 × CORE: a river is narrower), plus the lake water within GROW of that
// core. Narrow water no core reaches (rivers, channels, ditches) is no lake: it stays as it is. Components are
// 4-connected and named by the index of their first core pixel in scan order (north row first).

/** Metres from land a lake's core is (a river under 2 × CORE wide has none). */
export const CORE = 20;
/** Lake water this far from a core (m) is the core's lake. */
export const GROW = 30;

/**
 * `mask` (n × n, 1: lake water by the lake rule), `px` m a pixel. Returns for each pixel its lake's name (the
 * index of its first core pixel) or −1, and the names in scan order.
 */
export function blockLakes(mask: Uint8Array, n: number, px: number): { lake: Int32Array; names: number[] } {
    const N = n * n, lake = new Int32Array(N).fill(-1);
    // distance (in pixels, 3-4 chamfer / 3) from each water pixel to land; the block's edge isn't land
    const d = new Float32Array(N);
    for (let i = 0; i < N; i++) d[i] = mask[i] ? 1e6 : 0;
    const get = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 1e6 : d[y * n + x]!);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const k = y * n + x;
        if (!d[k]) continue;
        d[k] = Math.min(d[k]!, get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + Math.SQRT2, get(x + 1, y - 1) + Math.SQRT2);
    }
    for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) {
        const k = y * n + x;
        if (!d[k]) continue;
        d[k] = Math.min(d[k]!, get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + Math.SQRT2, get(x - 1, y + 1) + Math.SQRT2);
    }
    const coreAt = CORE / px;
    // the cores, labelled by their first pixel
    const names: number[] = [];
    const stack: number[] = [];
    for (let k = 0; k < N; k++) {
        if (lake[k] !== -1 || d[k]! < coreAt) continue;
        names.push(k); lake[k] = k; stack.push(k);
        while (stack.length) {
            const q = stack.pop()!, x = q % n, y = (q - x) / n;
            for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
                if (u < 0 || v < 0 || u >= n || v >= n) continue;
                const r = v * n + u;
                if (lake[r] === -1 && d[r]! >= coreAt) { lake[r] = k; stack.push(r); }
            }
        }
    }
    // the water round the cores, out to GROW, in rings (the nearest core's; in a tie the one met first)
    let ring: number[] = [];
    for (let k = 0; k < N; k++) if (lake[k] !== -1) ring.push(k);
    for (let step = 0; step < Math.round(GROW / px); step++) {
        const next: number[] = [];
        for (const q of ring) {
            const x = q % n, y = (q - x) / n;
            for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
                if (u < 0 || v < 0 || u >= n || v >= n) continue;
                const r = v * n + u;
                if (mask[r] && lake[r] === -1) { lake[r] = lake[q]!; next.push(r); }
            }
        }
        ring = next;
    }
    return { lake, names };
}
