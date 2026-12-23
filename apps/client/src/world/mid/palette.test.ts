import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color, SRGBColorSpace } from 'three';
import { decodeMid } from './format.ts';
import { crc32, recolour, WATER_CLASS } from './palette.ts';

const TEAL: [number, number, number] = [0x12, 0x93, 0xaa];

describe('a block\'s palette', () => {
    it('water, and nothing else, is so much bluer than it is green that the shader takes it for water (BlockLayer.tsx)', () => {
        const { png } = decodeMid(new Uint8Array(readFileSync(resolve(process.cwd(), '../../town/far/f0_0.bin'))));
        const v = new DataView(png.buffer, png.byteOffset), c = new Color();
        let o = 8;
        while (String.fromCharCode(...png.slice(o + 4, o + 8)) !== 'PLTE') o += 12 + v.getUint32(o);
        for (let i = 0; i < v.getUint32(o) / 3; i++) {
            c.setRGB(png[o + 8 + i * 3]! / 255, png[o + 9 + i * 3]! / 255, png[o + 10 + i * 3]! / 255, SRGBColorSpace);
            if (i === WATER_CLASS) expect(c.b - c.g).toBeGreaterThan(0.045);
            else expect(c.b - c.g, `class ${i}`).toBeLessThan(0.01);
        }
    });
    it('changing a colour changes that entry only, and the chunk stays valid (its CRC)', () => {
        const b = decodeMid(new Uint8Array(readFileSync(resolve(process.cwd(), '../../town/far/f0_0.bin'))));
        const out = recolour(b.png, WATER_CLASS, TEAL);
        expect(out.length).toBe(b.png.length);
        let diff = 0;
        for (let i = 0; i < out.length; i++) if (out[i] !== b.png[i]) diff++;
        expect(diff).toBeGreaterThan(0);
        expect(diff).toBeLessThanOrEqual(7);    // three colour bytes and the four of the CRC
        // find PLTE and check its CRC and entry
        const v = new DataView(out.buffer, out.byteOffset);
        let o = 8;
        while (String.fromCharCode(...out.slice(o + 4, o + 8)) !== 'PLTE') o += 12 + v.getUint32(o);
        const len = v.getUint32(o);
        expect(v.getUint32(o + 8 + len)).toBe(crc32(out, o + 4, o + 8 + len));
        expect([...out.slice(o + 8 + WATER_CLASS * 3, o + 11 + WATER_CLASS * 3)]).toEqual(TEAL);
    });
});
