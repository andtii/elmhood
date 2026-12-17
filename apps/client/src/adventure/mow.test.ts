import { describe, expect, it } from 'vitest';
import { CELLS, NU, NV, cellAt, cellsUnder, onField } from './mow.ts';

describe('Liatorp Adventures: the pitch to mow', () => {
    it('cuts the south half into cells of about 5 m', () => {
        expect(NU).toBeGreaterThanOrEqual(9);
        expect(NV).toBeGreaterThanOrEqual(12);
        expect(CELLS).toBe(NU * NV);
        for (let i = 0; i < CELLS; i++) { const c = cellAt(i); expect(onField(c.x, c.z)).toBe(true); }
    });
    it('cuts the cell under the mower, and its neighbour when between two', () => {
        const c = cellAt(NU + 1);
        expect(cellsUnder(c.x, c.z)).toContain(NU + 1);
        const d = cellAt(NU + 2), mid = { x: (c.x + d.x) / 2, z: (c.z + d.z) / 2 };
        expect(cellsUnder(mid.x, mid.z)).toEqual(expect.arrayContaining([NU + 1, NU + 2]));
        expect(cellsUnder(7000, -12000)).toEqual([]);
    });
    it('walking every row mows it all', () => {
        const done = new Set<number>();
        for (let b = 0; b < NV; b++) for (let a = 0; a < NU; a++) { const c = cellAt(b * NU + a); for (const i of cellsUnder(c.x, c.z)) done.add(i); }
        expect(done.size).toBe(CELLS);
    });
});
