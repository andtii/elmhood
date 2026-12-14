import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeMid } from './format.ts';
import { crc32, FAR_WATER, recolour, WATER_CLASS } from './palette.ts';

describe('the far blocks\' water in the near water\'s colour', () => {
    it('changes the water\'s palette entry only, and the chunk stays valid (its CRC)', () => {
        const b = decodeMid(new Uint8Array(readFileSync(resolve(process.cwd(), '../../town/far/f0_0.bin'))));
        const out = recolour(b.png, WATER_CLASS, FAR_WATER);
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
        expect([...out.slice(o + 8 + WATER_CLASS * 3, o + 11 + WATER_CLASS * 3)]).toEqual(FAR_WATER);
    });
});
