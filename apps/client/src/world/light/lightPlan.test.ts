import { describe, expect, it } from 'vitest';
import { wantsLight } from './lightPlan.ts';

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
});
