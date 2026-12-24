// The asphalt between a pavement and a large house: found along the street, of its own grey, with its joint, drains and mends.
import { describe, expect, it } from 'vitest';
import type { XZ } from '@elmhood/town-kit';
import { ageOf, asStreet, drainsOf, forecourtsOf, groundOf, jointOf } from './forecourts.ts';

const street = { pts: [[0, 0], [60, 0]] as XZ[], width: 6, edge: 'w1:0' };
/** asphalt south of the pavement (z from 5) from x = 10 to 50: 6 m deep, but 3 where a house stands nearer (x over 40) */
const free = ([x, z]: XZ) => x > 9.5 && x < 50.5 && z > 5 && z < (x > 40.5 ? 8 : 11);

describe('the asphalt before a large house', () => {
    const all = forecourtsOf(street, 2, free), f = all[0]!;
    it('is found on its own side of the street alone, as long and as deep as it is', () => {
        expect(all.length).toBe(1);
        expect(f.a).toEqual([10, 5]); expect(f.b).toEqual([50, 5]); expect(f.out[1]).toBe(1);
        expect(f.deep).toBeCloseTo(6, 1); expect(Math.min(...f.far)).toBeCloseTo(3, 1);
    });
    it('is none where it is only a wide pavement, or only a few steps long', () => {
        expect(forecourtsOf(street, 2, ([, z]) => z > 5 && z < 6.4)).toEqual([]);
        expect(forecourtsOf(street, 2, ([x, z]) => z > 5 && z < 11 && x > 10 && x < 14)).toEqual([]);
    });
    it('is laid over all of it and nowhere else', () => {
        const area = groundOf(f).reduce((s, p) => s + Math.abs(p.reduce((q, [x, , z], i) => { const [x1, , z1] = p[(i + 1) % p.length]!; return q + x! * z1! - x1! * z!; }, 0)) / 2, 0);
        expect(area).toBeGreaterThan(30 * 6 + 10 * 3 - 5); expect(area).toBeLessThan(30 * 6 + 10 * 3 + 5);
        expect(groundOf(f).length).toBeLessThan(5);
        for (const p of [...groundOf(f), ...jointOf(f)].flat()) { expect(p[2]).toBeGreaterThanOrEqual(5); expect(p[2]).toBeLessThan(11.1); }
    });
    it('has a drain a stretch, none where it is shallow, and is mended along its middle', () => {
        expect(drainsOf(f).length).toBeGreaterThan(0);
        for (const { p } of drainsOf(f)) expect(p[1]).toBeCloseTo(5 + f.deep * 0.55, 3);
        expect(drainsOf({ ...f, deep: 2 })).toEqual([]);
        expect(asStreet(f).pts[0]![1]).toBeCloseTo(5 + f.deep / 2, 3); expect(asStreet(f).width).toBe(f.deep);
    });
    it('is always seen to be of another grey than the pavement', () => {
        for (let i = 0; i < 40; i++) { const age = Math.abs(ageOf({ along: `w${i}:0:1` })); expect(age).toBeGreaterThanOrEqual(0.5); expect(age).toBeLessThanOrEqual(1); }
    });
    it('has one grey along a side of the street, round its bend too, and another across it', () => {
        const bent = { pts: [[0, 0], [30, 0], [60, 8]] as XZ[], width: 6, edge: 'w1:0' }, both = forecourtsOf(bent, 2, ([x, z]) => x > 1 && x < 59 && Math.abs(z) < 20);
        const ages = (side: string) => both.filter((q) => q.along === `w1:0:${side}`).map(ageOf);
        expect(ages('1').length).toBe(2); expect(ages('-1').length).toBe(2);
        expect(new Set(ages('1')).size).toBe(1); expect(new Set(ages('-1')).size).toBe(1);
        expect(ages('1')[0]).not.toBe(ages('-1')[0]);
    });
});
