// The mid and far layers' blocks (world/mid/): what a square of land looks like from afar, as
// bytes. Mid blocks (1 km, 4 x 4 tiles) are written at build time from the tiles
// (tools/scripts/midblocks.ts); far blocks (5 km of the region round the town, 5 x 5 sub-cells of
// 1 km) by the pipeline from OpenStreetMap (tools/pipeline/src/build-far.ts). Read in the mid
// worker. Pure: no DOM, no three.
//
// Layout, little-endian:
//   'EMB2'  u32 magic
//   i16 bx, i16 by, u16 n, u16 size (m), u8 subs, u8 0, u16 0
//   u32 cells                                   bit k = sub-cell k has land: k = row·subs + col, row 0 north
//   f32 hMin, f32 hStep                         heights = hMin + u16 · hStep
//   u16[n·n] heights                            row j from the north edge, column i from the west
//   u8[(n−1)²] forest                           share of each grid cell under forest, 0..255
//   u32 count, f32[count·8] buildings, u8[count·4] looks
//      building: cx, cz, angle, len, wid, base, height, roof height
//      look: roof shape (0 flat, 1 gabled, 2 hipped) + 4 · the roof's colour (0: any; else ROOF_TINTS[k - 1]), wall r, g, b
//      len and wid both below 0: one more box of the building before it. (Half a turn: a page from before that, open over a release, draws the
//      same box. The blocks' names have no hash, so what is changed here must be read by the page before too.)
//   u32 bytes, PNG                              the ground's colours, north up, west left

export const MID = 1000;          // a block's side (m): 4 x 4 tiles
export const MID_N = 41;          // height samples per side (25 m apart: 10 per tile)
export const MAGIC = 0x32424d45;  // 'EMB2'

/** The roofs' colours as told in a block (sRGB): the nearest of these. */
export const ROOF_TINTS: readonly (readonly [number, number, number])[] = [
    [0x2f, 0x31, 0x33], [0x3c, 0x3d, 0x3f], [0x5a, 0x5c, 0x5e], [0x8c, 0x8f, 0x92], [0x5c, 0x44, 0x36], [0x77, 0x48, 0x38], [0x8c, 0x5a, 0x46], [0xa0, 0x64, 0x4a], [0x6b, 0x2f, 0x24], [0x4f, 0x6a, 0x58],
];
/** A building's `tint` for a roof of this colour. */
export function roofTint(r: number, g: number, b: number): number {
    const far = (t: readonly [number, number, number]) => Math.hypot(t[0] - r, t[1] - g, t[2] - b);
    return ROOF_TINTS.reduce((best, t, k) => (far(t) < far(ROOF_TINTS[best]!) ? k : best), 0) + 1;
}

export type MidBuilding = { /** one more box of the building before it: it lies in that one's sub-cell, and begins at its base and not a little under */ more?: boolean;  /** the roof's colour: ROOF_TINTS[tint - 1] */ tint?: number;  cx: number; cz: number; angle: number; len: number; wid: number; base: number; height: number; roofH: number; roof: number; rgb: [number, number, number] };
export type MidBlock = {
    bx: number; by: number; n: number;
    /** the block's side (m), and how many sub-cells along it (mid: 4 tiles; far: 5 of 1 km) */
    size: number; subs: number;
    /** which sub-cells (row-major from the north-west) the block has */
    cells: number;
    heights: Float32Array;
    forest: Uint8Array;
    buildings: MidBuilding[];
    png: Uint8Array;
};

/** The block (x, z) lies in: bx east, by north (as tiles: block (bx, by) covers x in [1000·bx, 1000·(bx+1)), z in (−1000·(by+1), −1000·by]). */
export const midOf = (x: number, z: number) => ({ bx: Math.floor(x / MID), by: Math.floor(-z / MID) });
export const midId = (bx: number, by: number) => `m${bx}_${by}`;
export function parseMidId(id: string) {
    const m = /^m(-?\d+)_(-?\d+)$/.exec(id);
    if (!m) throw new Error(`not a mid block id: ${id}`);
    return { bx: Number(m[1]), by: Number(m[2]) };
}
/** The block's north-west corner (minimum x and z). */
export const midCorner = (bx: number, by: number) => ({ x: bx * MID, z: -(by + 1) * MID });
/** The sub-tile of a block that tile (tx, ty) is (row 0 north). */
export const subOf = (bx: number, by: number, tx: number, ty: number) => (by * 4 + 3 - ty) * 4 + (tx - bx * 4);

export function encodeMid(b: MidBlock): Uint8Array {
    const n = b.n, nb = b.buildings.length;
    let lo = Infinity, hi = -Infinity;
    for (const h of b.heights) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (!Number.isFinite(lo)) { lo = 0; hi = 0; }
    const step = Math.max((hi - lo) / 65535, 0.001);
    const bytes = 4 + 16 + 8 + n * n * 2 + (n - 1) * (n - 1) + 4 + nb * 32 + nb * 4 + 4 + b.png.length;
    const out = new Uint8Array(bytes), v = new DataView(out.buffer);
    let o = 0;
    v.setUint32(o, MAGIC, true); o += 4;
    v.setInt16(o, b.bx, true); v.setInt16(o + 2, b.by, true); v.setUint16(o + 4, n, true); v.setUint16(o + 6, b.size, true);
    v.setUint8(o + 8, b.subs); v.setUint32(o + 12, b.cells >>> 0, true); o += 16;
    v.setFloat32(o, lo, true); v.setFloat32(o + 4, step, true); o += 8;
    for (let i = 0; i < n * n; i++, o += 2) v.setUint16(o, Math.round((b.heights[i]! - lo) / step), true);
    out.set(b.forest, o); o += (n - 1) * (n - 1);
    v.setUint32(o, nb, true); o += 4;
    for (const k of b.buildings) for (const f of [k.cx, k.cz, k.angle, k.more ? -k.len : k.len, k.more ? -k.wid : k.wid, k.base, k.height, k.roofH]) { v.setFloat32(o, f, true); o += 4; }
    for (const k of b.buildings) { out[o++] = k.roof + 4 * (k.tint ?? 0); out[o++] = k.rgb[0]; out[o++] = k.rgb[1]; out[o++] = k.rgb[2]; }
    v.setUint32(o, b.png.length, true); o += 4;
    out.set(b.png, o);
    return out;
}

export function decodeMid(bytes: Uint8Array): MidBlock {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let o = 0;
    if (v.getUint32(o, true) !== MAGIC) throw new Error('not a mid block');
    o += 4;
    const bx = v.getInt16(o, true), by = v.getInt16(o + 2, true), n = v.getUint16(o + 4, true), size = v.getUint16(o + 6, true);
    const subs = v.getUint8(o + 8), cells = v.getUint32(o + 12, true); o += 16;
    const lo = v.getFloat32(o, true), step = v.getFloat32(o + 4, true); o += 8;
    const heights = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++, o += 2) heights[i] = lo + v.getUint16(o, true) * step;
    const forest = bytes.slice(o, o + (n - 1) * (n - 1)); o += (n - 1) * (n - 1);
    const nb = v.getUint32(o, true); o += 4;
    const buildings: MidBuilding[] = [];
    const f0 = o, l0 = o + nb * 32;
    for (let k = 0; k < nb; k++) {
        const f = (j: number) => v.getFloat32(f0 + k * 32 + j * 4, true), l = l0 + k * 4;
        const tint = bytes[l]! >> 2;
        buildings.push({ cx: f(0), cz: f(1), angle: f(2), len: Math.abs(f(3)), wid: Math.abs(f(4)), base: f(5), height: f(6), roofH: f(7), roof: bytes[l]! & 3, /* (one this page doesn't know: none) */ ...(ROOF_TINTS[tint - 1] ? { tint } : {}), ...(f(3) < 0 ? { more: true } : {}), rgb: [bytes[l + 1]!, bytes[l + 2]!, bytes[l + 3]!] });
    }
    o = l0 + nb * 4;
    const len = v.getUint32(o, true); o += 4;
    return { bx, by, n, size, subs, cells, heights, forest, buildings, png: bytes.slice(o, o + len) };
}
