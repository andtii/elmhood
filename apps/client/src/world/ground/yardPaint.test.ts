import { expect, test } from 'vitest';
import type { XZ } from '@elmhood/protocol';
import { alongYard, fromYard, yardLook, yardStrips, yardWay } from './yardPaint.ts';

const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const yard = { id: 'w1', ring: box(0, 0, 80, 50) };

test('the lanes run along the largest house\'s longest wall', () => {
    expect(yardWay([{ footprint: box(0, 0, 10, 8) }, { footprint: box(0, 0, 20, 60) }])).toEqual([0, 1]);
    const p = fromYard([0.6, 0.8], 3, -2), [u, v] = alongYard([0.6, 0.8], p);
    expect([u, v].map((n) => +n.toFixed(6))).toEqual([3, -2]);
});

test('lanes cover the yard, and have the same tone in the next tile', () => {
    const a = yardLook(yard, [1, 0]), b = yardLook({ id: 'w1', ring: box(80, 0, 160, 50) }, [1, 0]);
    expect(a.lanes[0]!.n * 4.2 - 2.1).toBeLessThanOrEqual(0);
    expect(a.lanes.at(-1)!.n * 4.2 + 2.1).toBeGreaterThanOrEqual(50);
    expect(b.lanes).toEqual(a.lanes);
    expect(yardLook(yard, [1, 0])).toEqual(a);
});

test('what is mended lies in the yard, none over another; a small one has none', () => {
    const { dug } = yardLook({ id: 'w2', ring: box(0, 0, 160, 120) }, [1, 0]);
    expect(dug.length).toBeGreaterThan(10);
    for (const [i, d] of dug.entries()) {
        expect(d.u0 >= 0 && d.u1 <= 160 && d.v0 >= 0 && d.v1 <= 120).toBe(true);
        expect(dug.some((o, j) => j !== i && o.u0 < d.u1 && d.u0 < o.u1 && o.v0 < d.v1 && d.v0 < o.v1)).toBe(false);
    }
    expect(yardLook({ id: 'w3', ring: box(0, 0, 20, 20) }, [1, 0])).toMatchObject({ dug: [], cracks: [] });
});

test('strips of tar only where the yard is free, narrow ones', () => {
    const look = yardLook(yard, [1, 0]), free = (p: XZ) => p[0] > 0 && p[0] < 80 && p[1] > 0 && p[1] < 50 && !(p[0] > 30 && p[0] < 50 && p[1] > 10 && p[1] < 40);
    const strips = yardStrips(look, free);
    expect(strips.length).toBeGreaterThan(10);
    for (const s of strips) for (const [x, , z] of s) expect(x! > 30.2 && x! < 49.8 && z! > 10.2 && z! < 39.8).toBe(false);
    expect(yardStrips(look, () => false)).toEqual([]);
});
