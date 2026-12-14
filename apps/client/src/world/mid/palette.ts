// The far and mid blocks' water drawn in the near water's colour as it looks from afar (sky in it), so the
// two meet with no edge (world/water/material.ts): the blocks' land picture is a palette PNG (its classes,
// tools/scripts/mapimage.ts), so one entry of its PLTE is changed before it is decoded. Pure.

/** The water class's palette entry (mapimage.ts PALETTE). */
export const WATER_CLASS = 12;
/** The near water seen from some hundred metres: the sky's light in it. */
export const FAR_WATER: [number, number, number] = [0x74, 0x93, 0xaa];

const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
})();
export function crc32(bytes: Uint8Array, from: number, to: number): number {
    let c = 0xffffffff;
    for (let i = from; i < to; i++) c = CRC[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** `png` with palette entry `index` set to `rgb` (a copy; the same bytes if it has no such entry). */
export function recolour(png: Uint8Array, index: number, rgb: [number, number, number]): Uint8Array {
    const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
    for (let o = 8; o + 8 <= png.length;) {
        const len = v.getUint32(o), type = String.fromCharCode(png[o + 4]!, png[o + 5]!, png[o + 6]!, png[o + 7]!);
        if (type === 'PLTE') {
            if ((index + 1) * 3 > len) return png;
            const out = png.slice(), d = o + 8 + index * 3;
            out[d] = rgb[0]; out[d + 1] = rgb[1]; out[d + 2] = rgb[2];
            new DataView(out.buffer).setUint32(o + 8 + len, crc32(out, o + 4, o + 8 + len));
            return out;
        }
        if (type === 'IDAT' || type === 'IEND') return png;
        o += 12 + len;
    }
    return png;
}
