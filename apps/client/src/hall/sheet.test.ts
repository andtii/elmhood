import { expect, test, vi } from 'vitest';
import { rowsFor } from './atlas.ts';
import { heldRows, heldSheet, type Rows, type Sheet } from './sheet.ts';

test('a board\'s sheet is made when somebody comes near, kept while they are about, and let go of when they have left', () => {
    const made: Sheet[] = [], make = vi.fn(() => { const s = { drop: vi.fn() } as unknown as Sheet; made.push(s); return s; });
    let s: Sheet | null = null;
    const at = (d: number) => (s = heldSheet(s, d, 90, make));
    expect(at(300)).toBeNull();
    expect(at(89)).toBe(made[0]);
    expect(at(5)).toBe(made[0]);
    expect(at(119)).toBe(made[0]);
    expect(at(121)).toBeNull();
    expect(made[0]!.drop).toHaveBeenCalledOnce();
    expect(at(100)).toBeNull();
    expect(at(80)).toBe(made[1]);
    expect(make).toHaveBeenCalledTimes(2);
});

test('a note more than there is room for gets a new, higher sheet, and the old one is let go of', () => {
    const made: (Sheet & { rows: number })[] = [], v: Rows = { atlas: null, rows: 1 };
    const make = (rows: number) => { const s = { drop: vi.fn(), rows } as unknown as Sheet & { rows: number }; made.push(s); return s; };
    const up = (notes: number, d = 5) => heldRows(v, rowsFor(notes), d, 90, make);
    expect(up(39)).toBe(true);
    expect(made[0]!.rows).toBe(4);
    expect(up(40)).toBe(false);          // the last free square of the fourth row
    expect(up(41)).toBe(true);
    expect(v.atlas).toBe(made[1]);
    expect(made[1]!.rows).toBe(5);
    expect(made[0]!.drop).toHaveBeenCalledOnce();
    expect(up(40)).toBe(true);           // taken down again
    expect(made[2]!.rows).toBe(4);
    expect(made[1]!.drop).toHaveBeenCalledOnce();
    expect(up(40, 200)).toBe(true);      // gone from there
    expect(v.atlas).toBeNull();
    expect(up(55, 200)).toBe(false);     // nothing is made for nobody
    expect(made.length).toBe(3);
});
