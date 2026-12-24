// Lakes: where the water stands and how the ground goes down under it, for the light ground and the
// towns' tiles alike. Pure: numbers in, numbers out, the same on every client.
//
// The water's level is the terrain model's over the lake (Copernicus DEM gives a lake its surface, flat);
// the ground under the water goes down from the shore, and the land within BANK of it eases down to the
// water, so the bank meets it.

/** How deep the water is (m) `d` metres in from the shore: 0 at the shore, SHALLOW by SHELF in, DEEP at 40 m (full wave exposure), then the basin. */
export const SHALLOW = 1.5, SHELF = 15, DEEP = 2.5, DEEP_AT = 40, BASIN = 6, BASIN_AT = 65;
/** Land within this of a lake (m) eases down to the water's level. */
export const BANK = 10;
/** The widest bank anywhere (m): how far from a shore the lake field answers. */
export const WIDE = 20;
/** The land at the shore is this much over the water (m). */
export const FREEBOARD = 0.15;
/** Deeper than this (m) nobody wades. */
export const WADE = 0.9;
/** How far up the land the shore's band of sand and stones is looked for (m): the ground's material draws it by
 *  height over the water's level (ground/materials.ts SHORE_FRAG), from a vertex attribute of (level × near, near). */
export const SHORE_REACH = 15;
/** How near the shore a place `d` m from it is, 1..0: in the water and at its edge 1, and on land less and less, so that where the land lies as low as
 *  the shore itself for a long way (a road's bank between two lakes) the sand still gives way to grass some metres in. */
export const nearShore = (d: number) => (d >= SHORE_REACH ? 0 : Math.max(0.03, Math.min(1, 1 - (d - 0.5) / 5)));
/** Sets vertex k's shore attribute from the lake field there (null: no lake near). */
export function setShore(out: Float32Array, k: number, sh: { d: number; level: number } | null) {
    const near = sh ? nearShore(sh.d) : 0;
    out[k * 2] = near ? sh!.level * near : 0; out[k * 2 + 1] = near;
}

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** The water's depth `d` m in from the shore. */
export function lakeDepth(d: number): number {
    if (d <= 0) return 0;
    if (d <= SHELF) return SHALLOW * smooth(d / SHELF);
    if (d > DEEP_AT) return DEEP + (BASIN - DEEP) * smooth((d - DEEP_AT) / (BASIN_AT - DEEP_AT));
    return SHALLOW + (DEEP - SHALLOW) * smooth((d - SHELF) / (DEEP_AT - SHELF));
}

/** The ground `d` m from a lake's shore (d < 0: in the water, −d in) where the land would be at `land` and the
 *  water stands at `level`: under water the lake's bottom, on land within BANK eased down to the shore. */
export function shoreGround(d: number, land: number, level: number): number {
    if (d < 0) return level - lakeDepth(-d);
    if (d >= BANK) return land;
    const shore = level + FREEBOARD;
    return land >= shore ? shore + (land - shore) * smooth(d / BANK) : land;
}

/**
 * The distance (m) from each pixel of a `w` × `h` mask (1: water) to the nearest pixel of the other kind:
 * positive on land (to the water), negative in the water (to the land), `px` metres a pixel, measured
 * between pixels' middles less half a pixel, so a shore lies between a land pixel and a water pixel.
 * Two passes of a 3-4 chamfer: good to a few per cent. `far` where there is none within the mask.
 */
export function shoreDistance(mask: Uint8Array, w: number, h: number, px: number, far = 1e6): Float32Array {
    const out = new Float32Array(w * h);
    const one = (water: boolean) => {
        const d = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) d[i] = (mask[i] === 1) === water ? far : 0;
        const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? far : d[y * w + x]!);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = y * w + x;
            if (d[k] === 0) continue;
            d[k] = Math.min(d[k]!, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + Math.SQRT2, at(x + 1, y - 1) + Math.SQRT2);
        }
        for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
            const k = y * w + x;
            if (d[k] === 0) continue;
            d[k] = Math.min(d[k]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + Math.SQRT2, at(x - 1, y + 1) + Math.SQRT2);
        }
        return d;
    };
    const toWater = one(false), toLand = one(true);
    for (let i = 0; i < w * h; i++) out[i] = mask[i] === 1 ? -Math.max(0, toLand[i]! - 0.5) * px : Math.max(0, toWater[i]! - 0.5) * px;
    return out;
}

/** The water surface over a grid of levels (`n` × `n` pixels of `px` m from (x0, z0), north row first; NaN: no
 *  water): one continuous mesh, its corners shared, each corner at the mean level of the pixels with water
 *  round it, so the surface has no seams. Positions and indices, for one mesh. */
export function waterQuads(x0: number, z0: number, levels: Float32Array, n: number, px: number, streams?: import('./streams.ts').Streams): { position: Float32Array; index: Uint32Array } {
    const m = n + 1, vid = new Int32Array(m * m).fill(-1), pos: number[] = [], idx: number[] = [];
    const corner = (ci: number, cj: number) => {
        const k = cj * m + ci;
        if (vid[k]! >= 0) return vid[k]!;
        let sum = 0, c = 0;
        for (const [di, dj] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
            const i = ci + di, j = cj + dj;
            if (i < 0 || j < 0 || i >= n || j >= n) continue;
            const l = levels[j * n + i]!;
            if (!Number.isNaN(l)) { sum += l; c++; }
        }
        vid[k] = pos.length / 3;
        pos.push(x0 + ci * px, sum / c, z0 + cj * px);
        return vid[k]!;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        if (Number.isNaN(levels[j * n + i]!)) continue;
        const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
        // facing up (+y), as the ground's triangles
        idx.push(a, c, d, a, d, b);
    }
    if (streams) {
        const base = pos.length / 3;
        for (const v of streams.position) pos.push(v);
        for (const i of streams.index) idx.push(base + i);
    }
    return { position: Float32Array.from(pos), index: Uint32Array.from(idx) };
}
