import { describe, expect, it } from 'vitest';
import { blockLakes } from './blockLakes.ts';

/** An n × n mask from rows of '#' (water) and '.' (land). */
const mask = (rows: string[]) => Uint8Array.from(rows.join('').split('').map((c) => (c === '#' ? 1 : 0)));

describe('the lakes of a block', () => {
    it('a lake wide enough has a core; a river beside it doesn\'t, and isn\'t part of it', () => {
        const rows: string[] = [];
        for (let y = 0; y < 20; y++) {
            let r = '';
            for (let x = 0; x < 20; x++) r += (x >= 2 && x < 14 && y >= 2 && y < 14) || (x === 17 && y >= 0) || (y === 16 && x >= 0 && x < 17) ? '#' : '.';
            rows.push(r);
        }
        const { lake, names } = blockLakes(mask(rows), 20, 10);
        expect(names.length).toBe(1);
        expect(lake[7 * 20 + 7]).toBe(names[0]);         // the middle of the lake
        expect(lake[2 * 20 + 2]).toBe(names[0]);         // its corner (grown back to the shore)
        expect(lake[16 * 20 + 5]).toBe(-1);              // the river (one pixel wide)
        expect(lake[5 * 20 + 17]).toBe(-1);
    });
    it('two lakes get two names, by their first core pixel in scan order, the same every time', () => {
        const rows: string[] = [];
        for (let y = 0; y < 20; y++) { let r = ''; for (let x = 0; x < 20; x++) r += (x < 8 && y < 8) || (x >= 12 && y >= 12) ? '#' : '.'; rows.push(r); }
        const a = blockLakes(mask(rows), 20, 10), b = blockLakes(mask(rows), 20, 10);
        expect(a.names.length).toBe(2);
        expect(a.names[0]!).toBeLessThan(a.names[1]!);
        expect([...a.lake]).toEqual([...b.lake]);
    });
});
