import { describe, expect, it } from 'vitest';
import { retryIn } from '../stream/retry.ts';
import { edgeSigs, landingOf, landsAt, remakeDue, LIGHT_MIN, lightCap, stepGate, wantsLight } from './lightPlan.ts';
import { light } from './state.ts';
import { Obstacles } from '../../map/landing.ts';
import { LAKE_N } from './lightWork.ts';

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
    it('between the towns a jump lands once the far blocks are known, never beyond the region', () => {
        light.far = null;
        expect(landsAt(2229, -4476)).toBe(false);
        light.far = new Set(['f0_0', 'f0_1', 'f0_2', 'f1_1', 'f1_2']);
        expect(landsAt(2229, -4476)).toBe(true);
        expect(landsAt(74, -60)).toBe(true);
        expect(landsAt(-40000, 0)).toBe(false);
        light.far = null;
    });
    it('a landing in a light cell keeps clear of its lakes and the rails', () => {
        const lake = new Uint8Array(LAKE_N * LAKE_N);
        for (let i = 0; i < 10; i++) lake[5 * LAKE_N + i] = 1;    // a strip of lake, 100 m long, in row 5
        // cell (0, 0): x 0..250, z -250..0; a rail along x = 200
        const t = landingOf(0, 0, lake, new Float32Array([200, 0, -250, 200, 0, 0]));
        expect(t.areas.length).toBe(1);
        const o = new Obstacles([t], 50, -195, 80);
        expect(o.clear(50, -195)).toBe(false);         // in the lake (z -200..-190)
        expect(o.clear(50, -150)).toBe(true);
        expect(new Obstacles([t], 200, -100, 80).clear(200.5, -100)).toBe(false);       // on the rails
    });
    it('a cell is made again when a tile beside it comes, but a failed remake waits like a failed load', () => {
        expect(remakeDue('n---', '----', undefined, 0)).toBe(true);
        expect(remakeDue('n---', 'n---', undefined, 0)).toBe(false);
        expect(remakeDue('----', 'n---', undefined, 0)).toBe(false);     // a tile gone: kept as it is
        expect(remakeDue('n--e', 'n---', 5000, 1000)).toBe(false);       // failed: not before 5 s
        // a tile beside it made again with another edge (its lakes came late): made again too
        const before = edgeSigs({ n: new Float32Array([1, 2, 3]) }), after = edgeSigs({ n: new Float32Array([1, 1.5, 3]) });
        expect(remakeDue('n---', 'n---', undefined, 0, after, before)).toBe(true);
        expect(remakeDue('n---', 'n---', undefined, 0, before, before)).toBe(false);
        expect(remakeDue('n--e', 'n---', 5000, 6000)).toBe(true);
    });
});
