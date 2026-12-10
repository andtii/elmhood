import { describe, expect, it } from 'vitest';
import { ironOf, type Street } from './iron.ts';

const street: Street = { pts: [[0, 0], [300, 0]], width: 6, edge: 'w1:0' };
const bounds = { minX: 0, maxX: 250, minZ: -125, maxZ: 125 };
const edge = (_x: number, z: number) => Math.abs(z) - 3;

describe('the iron in the streets', () => {
    const all = ironOf([street], bounds, edge, () => true);
    it('lies in this tile: drains along the kerb on both sides, covers out in the street', () => {
        expect(all.filter((i) => i.k === 'drain').length).toBeGreaterThan(5);
        expect(all.filter((i) => i.k === 'cover').length).toBeGreaterThan(3);
        for (const i of all) {
            expect(i.p[0]).toBeLessThan(250);
            expect(Math.abs(Math.abs(i.p[1]) - 2.7) < 1e-9).toBe(i.k === 'drain');
        }
        expect(new Set(all.filter((i) => i.k === 'drain').map((i) => Math.sign(i.p[1]))).size).toBe(2);
    });
    it('keeps off crossings, and out of junctions', () => {
        for (const i of ironOf([street], bounds, edge, (p) => p[0] > 100)) expect(i.p[0]).toBeGreaterThan(100);
        expect(ironOf([street], bounds, () => -6, () => true).every((i) => i.k === 'cover')).toBe(true);
    });
});
