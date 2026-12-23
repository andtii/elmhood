import { expect, it } from 'vitest';
import { DIRECTIONS, project } from './reflections.ts';

it('wraps a post across the texture seam, between the reflected foot and head', () => {
    const row = new Uint8Array(DIRECTIONS * 4);
    project(row, 10, 0, 1, 0.1, 1, 80);
    expect([...row.slice(0, 4)]).toEqual([25, 50, 80, 0]);
    expect(row.slice(-4)).toEqual(row.slice(0, 4));
    expect(row[4 * 3 + 2]).toBe(0);
    project(row, 10, 0, 1, 0.1, 0.4, 120);
    expect(row[2]).toBe(80);
});

it('skips the boat around the eye and the surface above a diver', () => {
    const row = new Uint8Array(DIRECTIONS * 4);
    project(row, 0, 0, 2, 1.6, 3, 120);
    project(row, -5, 0, -1, 0.1, 1, 80);
    expect(row.some(Boolean)).toBe(false);
});
