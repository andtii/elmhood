// Lakes: where the water stands and how the ground goes down under it, for the light ground and the
// towns' tiles alike. Pure: numbers in, numbers out, the same on every client.
//
// The water's level is the terrain model's over the lake (Copernicus DEM gives a lake its surface, flat);
// the ground under the water goes down from the shore, and the land within BANK of it eases down to the
// water, so the bank meets it.

/** How deep the water is (m) `d` metres in from the shore: 0 at the shore, SHALLOW by SHELF in, DEEP beyond. */
export const SHALLOW = 1.5, SHELF = 15, DEEP = 2.5, DEEP_AT = 40;
/** Land within this of a lake (m) eases down to the water's level. */
export const BANK = 10;
/** The land at the shore is this much over the water (m). */
export const FREEBOARD = 0.15;
/** Deeper than this (m) nobody wades. */
export const WADE = 0.9;

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** The water's depth `d` m in from the shore. */
export function lakeDepth(d: number): number {
    if (d <= 0) return 0;
    if (d <= SHELF) return SHALLOW * smooth(d / SHELF);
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
 *  water): a quad at its level for each pixel that has one. Positions and indices, for one mesh. */
export function waterQuads(x0: number, z0: number, levels: Float32Array, n: number, px: number): { position: Float32Array; index: Uint32Array } {
    let q = 0;
    for (let k = 0; k < n * n; k++) if (!Number.isNaN(levels[k]!)) q++;
    const position = new Float32Array(q * 12), index = new Uint32Array(q * 6);
    let v = 0, o = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const l = levels[j * n + i]!;
        if (Number.isNaN(l)) continue;
        const xa = x0 + i * px, xb = xa + px, za = z0 + j * px, zb = za + px, b = v / 3;
        position.set([xa, l, za, xb, l, za, xa, l, zb, xb, l, zb], v); v += 12;
        // facing up (+y): (a, c, d), (a, d, b) as the ground's triangles
        index.set([b, b + 2, b + 3, b, b + 3, b + 1], o); o += 6;
    }
    return { position, index };
}
