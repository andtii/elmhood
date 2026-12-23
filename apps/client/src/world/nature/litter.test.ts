// Fallen leaves: under the trees that shed them, more as they fall, the same ones each time, and none in summer.
import { describe, expect, it } from 'vitest';
import { seasonOf } from '../../sky/season.ts';
import { MOST, litterOf, litterTops, lying } from './litterPlan.ts';
import { SIZE, type TreeInst } from './placement.ts';
import { treeNow, turnOf } from './turn.ts';

const tree = (sp: TreeInst['sp'], x: number): TreeInst => ({ sp, x, y: 0, z: 10, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] });
const NOVEMBER = { leaves: 0, autumn: 1, dull: 0 };
/** the mean of many trees */
const share = (date: string) => { const s = seasonOf(date), n = 400; let sum = 0; for (let i = 0; i < n; i++) sum += lying(treeNow(i * 7.3, i * 3.1, s.leaves, s.autumn), s.autumn, s.dull); return sum / n; };

describe('fallen leaves', () => {
    it('come with the autumn, are most when the trees are bare, and are gone by summer', () => {
        expect(share('2026-07-10')).toBe(0); expect(share('2026-09-10')).toBe(0); expect(share('2026-06-05')).toBe(0);
        expect(share('2026-10-05')).toBeGreaterThan(0.1);
        const days = ['2026-10-05', '2026-10-20', '2026-10-28', '2026-11-08'].map(share);
        expect(days.toSorted((a, b) => a - b)).toEqual(days);
        expect(days.at(-1)).toBeGreaterThan(0.65);
        // (no leap at the turn of the year)
        expect(Math.abs(share('2027-01-02') - share('2026-12-30'))).toBeLessThan(0.05);
        expect(share('2027-03-20')).toBeGreaterThan(0.1); expect(share('2027-03-20')).toBeLessThan(0.65);
    });
    it('lie under the crowns of leafy trees only, more where more have fallen', () => {
        const trees = [tree('linden', 0), tree('birch', 100), tree('spruce', 200), tree('pine', 300)], all = litterOf(trees, NOVEMBER), some = litterOf(trees, { leaves: 1, autumn: 1, dull: 0 });
        expect(all.every((l) => trees.slice(0, 2).some((t) => Math.hypot(l.x - t.x, l.z - t.z) < SIZE[t.sp].crown * 1.3))).toBe(true);
        expect(all.length).toBeLessThanOrEqual(2 * MOST);
        expect(some.length).toBeGreaterThan(0); expect(some.length).toBeLessThan(all.length);
        for (const l of some) expect(all).toContainEqual(l);
        expect(litterOf(trees, { leaves: 1, autumn: 0, dull: 0 })).toEqual([]);
    });
});

describe('each tree in its own time', () => {
    it('a bare tree has dropped its leaves, one that still has them only a few', () => {
        const s = seasonOf('2026-10-25'), trees = Array.from({ length: 60 }, (_, i) => tree('linden', i * 40)), of = (t: TreeInst) => litterOf([t], s).length;
        const bare = trees.filter((t) => treeNow(t.x, t.z, s.leaves, s.autumn).bare), green = trees.filter((t) => !bare.includes(t));
        expect(bare.length).toBeGreaterThan(5); expect(green.length).toBeGreaterThan(5);
        expect(Math.min(...bare.map(of))).toBeGreaterThan(Math.max(...green.map(of)));
    });
    it('goes by whole numbers, spread evenly', () => {
        const all = Array.from({ length: 4000 }, (_, i) => turnOf((i % 64) * 3.7 - 90, Math.floor(i / 64) * 4.1 + 12000)), tenth = Array(10).fill(0) as number[];
        for (const [h] of all) tenth[Math.floor(h * 10)]!++;
        expect(Math.min(...tenth)).toBeGreaterThan(320); expect(Math.max(...tenth)).toBeLessThan(480);
        expect(turnOf(12345.67, -765.43)).toEqual(turnOf(Math.fround(12345.67), Math.fround(-765.43)));
    });
});
it('leaves lie on the pavement, on the ground beside it, and not half over the kerb', () => {
    const n = 51, grid = { step: 5, n, origin: [-125, -125], heights: Array(n * n).fill(0) } as unknown as Parameters<typeof litterTops>[1];
    // (a pavement east of x 10, 0.12 m up)
    const pave = { position: [10, 0.12, -60, 60, 0.12, -60, 60, 0.12, 60, 10, 0.12, 60], index: [0, 1, 2, 0, 2, 3] }, trees = [tree('maple', 10)], tops = litterTops(trees, grid, [pave]), all = litterOf(trees, NOVEMBER, tops), bare = litterOf(trees, NOVEMBER);
    expect(all.length).toBeLessThan(bare.length);
    expect(all.some((l) => l.x > 11 && l.y! > 0.1)).toBe(true); expect(all.some((l) => l.x < 9 && l.y === undefined)).toBe(true);
    expect(all.filter((l) => Math.abs(l.x - 10) < 0.5)).toEqual([]);
});
