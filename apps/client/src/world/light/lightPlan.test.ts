import { describe, expect, it } from 'vitest';
import { landsAt, LIGHT_MIN, lightCap, retryIn, stepGate, wantsLight } from './lightPlan.ts';

const all = () => true;
const tile = (x: number, z: number) => ({ tx: Math.floor(x / 250), ty: Math.floor(-z / 250) });

describe('where light ground goes', () => {
    it('never where a full tile is: Älmhult, Diö, Liatorp', () => {
        for (const [x, z] of [[0, 0], [600, -400], [4760, -9160], [7920, -12490]] as const) { const { tx, ty } = tile(x, z); expect(wantsLight(tx, ty, all)).toBe(false); }
    });
    it('between the towns, where there is a far block', () => {
        const { tx, ty } = tile(2229, -4476);
        expect(wantsLight(tx, ty, all)).toBe(true);
        expect(wantsLight(tx, ty, () => false)).toBe(false);
    });
    it('not beyond the region', () => {
        const { tx, ty } = tile(-40000, 0);
        expect(wantsLight(tx, ty, all)).toBe(false);
    });
    it('a jump lands in the towns only, never between them (no ground to stand on yet)', () => {
        for (const [x, z] of [[74, -60], [4760, -9160], [7920, -12490]] as const) expect(landsAt(x, z)).toBe(true);
        for (const [x, z] of [[2229, -4476], [2495, -5485], [-40000, 0]] as const) expect(landsAt(x, z)).toBe(false);
    });
    it('a cell that failed is asked for again after a while, longer each time, at most a minute', () => {
        expect([1, 2, 3, 4, 5, 6, 7, 20].map(retryIn)).toEqual([2, 4, 8, 16, 32, 60, 60, 60]);
    });
    it('full tiles and light cells share the tiles\' cap, but for the few cells ahead of a rider', () => {
        expect(lightCap(16, 0)).toBe(16);
        expect(lightCap(16, 11)).toBe(5);
        expect(lightCap(16, 15)).toBe(LIGHT_MIN);
        for (let t = 0; t <= 16 - LIGHT_MIN; t++) expect(t + lightCap(16, t)).toBe(16);
    });
    it('a cell not wanted at one of its steps is let go, even if wanted again before the last', () => {
        const wanted = [true, false, true, true];
        let k = 0;
        const go = stepGate(() => wanted[k++]!);
        expect([go(), go(), go(), go()]).toEqual([true, false, false, false]);
        const always = stepGate(() => true);
        expect([always(), always(), always()]).toEqual([true, true, true]);
    });
});
