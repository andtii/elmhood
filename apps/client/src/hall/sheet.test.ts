import { expect, test, vi } from 'vitest';
import { heldSheet, type Sheet } from './sheet.ts';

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
