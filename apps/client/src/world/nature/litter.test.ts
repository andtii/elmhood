// Fallen leaves: under the trees that shed them, more as they fall, the same ones each time, and none in summer.
import { describe, expect, it } from 'vitest';
import { seasonOf } from '../../sky/season.ts';
import { MOST, litterOf, lying } from './litterPlan.ts';
import { SIZE, type TreeInst } from './placement.ts';

const tree = (sp: TreeInst['sp'], x: number): TreeInst => ({ sp, x, y: 0, z: 10, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] });
const share = (date: string) => { const s = seasonOf(date); return lying(s.leaves, s.autumn, s.dull); };

describe('fallen leaves', () => {
    it('come with the autumn, are most when the trees are bare, and are gone by summer', () => {
        expect(share('2026-07-10')).toBe(0); expect(share('2026-09-10')).toBe(0); expect(share('2026-06-05')).toBe(0);
        expect(share('2026-10-05')).toBeGreaterThan(0.1);
        const days = ['2026-10-05', '2026-10-20', '2026-10-28', '2026-11-08'].map(share);
        expect(days.toSorted((a, b) => a - b)).toEqual(days);
        expect(days.at(-1)).toBeGreaterThan(0.7);
        // (no leap at the turn of the year)
        expect(Math.abs(share('2027-01-02') - share('2026-12-30'))).toBeLessThan(0.05);
        expect(share('2027-03-20')).toBeGreaterThan(0.1); expect(share('2027-03-20')).toBeLessThan(0.65);
    });
    it('lie under the crowns of leafy trees only, more where more have fallen', () => {
        const trees = [tree('linden', 0), tree('birch', 100), tree('spruce', 200), tree('pine', 300)], all = litterOf(trees, 1), some = litterOf(trees, 0.4);
        expect(all.every((l) => trees.slice(0, 2).some((t) => Math.hypot(l.x - t.x, l.z - t.z) < SIZE[t.sp].crown * 1.3))).toBe(true);
        expect(all.length).toBeLessThanOrEqual(2 * MOST);
        expect(some.length).toBeGreaterThan(0); expect(some.length).toBeLessThan(all.length);
        for (const l of some) expect(all).toContainEqual(l);
        expect(litterOf(trees, 0)).toEqual([]);
    });
});
