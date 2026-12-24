// Fallen leaves: under the trees that shed them, more as they fall, the same ones each time, and none in summer.
import { describe, expect, it } from 'vitest';
import { seasonOf } from '../../sky/season.ts';
import { GUTTER_EACH, MOST, ROW_EACH, blown, gutters, litterOf, litterTops, lying, windrowsOf } from './litterPlan.ts';
import { SIZE, type TreeInst } from './placement.ts';
import { TURNED, colourOf, treeNow, turnOf } from './turn.ts';

const tree = (sp: TreeInst['sp'], x: number): TreeInst => ({ sp, x, y: 0, z: 10, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] });
const NOVEMBER = { leaves: 0, autumn: 1, dull: 0 };
/** the mean of many trees */
const share = (date: string) => { const s = seasonOf(date), n = 400; let sum = 0; for (let i = 0; i < n; i++) sum += lying(treeNow({ x: i * 7.3, z: i * 3.1 }, s), s.autumn, s.dull); return sum / n; };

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
        const bare = trees.filter((t) => treeNow(t, s).bare), green = trees.filter((t) => !bare.includes(t));
        expect(bare.length).toBeGreaterThan(5); expect(green.length).toBeGreaterThan(5);
        expect(Math.min(...bare.map(of))).toBeGreaterThan(Math.max(...green.map(of)));
    });
    it('an oak long after the others: green when they turn, brown when they are bare, and bare before the year is out', () => {
        const all = Array.from({ length: 300 }, (_, i) => [i * 7.3, i * 3.1] as const), mean = (d: string, sp: string, of: 'bare' | 'turned') => all.reduce((sum, [x, z]) => sum + Number(treeNow({ x, z, sp }, seasonOf(d))[of]), 0) / all.length;
        expect(mean('2026-10-10', 'linden', 'turned')).toBeGreaterThan(0.4); expect(mean('2026-10-10', 'oak', 'turned')).toBe(0);
        expect(mean('2026-11-10', 'linden', 'bare')).toBeGreaterThan(0.8); expect(mean('2026-11-10', 'oak', 'bare')).toBeLessThan(0.1); expect(mean('2026-11-10', 'oak', 'turned')).toBeGreaterThan(0.8);
        for (const d of ['2026-12-10', '2026-12-31', '2027-01-01', '2027-03-20']) expect(mean(d, 'oak', 'bare'), d).toBe(1);
        expect(mean('2027-06-10', 'oak', 'bare')).toBe(0); expect(colourOf(3, 4, true)).toBe(TURNED.length - 1); expect(colourOf(3, 4)).toBeLessThan(TURNED.length - 1);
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
describe('leaves blown together', () => {
    const grid = { step: 5, n: 51, origin: [-125, -125], heights: Array(51 * 51).fill(0) } as unknown as Parameters<typeof litterTops>[1];
    const house = { footprint: [[0, 0], [12, 0], [12, 8], [0, 8]] as [number, number][] }, tile = { buildings: [house], barriers: [{ kind: 'hedge', h: 1, pts: [[-20, 20], [20, 20]] as [number, number][] }] };
    const rows = (trees: TreeInst[], strips: { a: [number, number]; b: [number, number]; w: number }[] = [], laid: Parameters<typeof windrowsOf>[4] = []) => { const r = windrowsOf(tile, [{ fences: [], strips }], trees, grid, laid); return Array.from({ length: r.length / ROW_EACH }, (_, i) => [r[i * ROW_EACH]!, r[i * ROW_EACH + 1]!] as const); };
    it('lie in the lee of the house and the hedge, right by them, where a leafy tree stands near', () => {
        const all = rows([tree('linden', 6), tree('birch', -8)]);
        expect(all.length).toBeGreaterThan(8);
        // (the wind is from the south-west: north and east of them)
        for (const [x, z] of all) expect((z < 0 && z > -0.6 && x > 0 && x < 12) || (x > 12 && x < 12.6) || (z < 20 && z > 18.5), `${x}, ${z}`).toBe(true);
        expect(rows([tree('spruce', 6)])).toEqual([]); expect(rows([{ ...tree('linden', 90), z: 90 }])).toEqual([]);
    });
    it('not on a path, nor on paving', () => {
        const trees = [tree('linden', 6)], path = { a: [6, -9] as [number, number], b: [6, 0] as [number, number], w: 1.4 };
        expect(rows(trees, [path]).filter(([x, z]) => z < 0 && Math.abs(x - 6) < 1.3)).toEqual([]);
        expect(rows(trees, [], [{ position: [-50, 0.12, -50, 50, 0.12, -50, 50, 0.12, 50, -50, 0.12, 50], index: [0, 1, 2, 0, 2, 3] }])).toEqual([]);
    });
    it('and in the gutter, against the kerb, by a leafy tree', () => {
        // (a street west of x 10, its kerb there)
        const kerbs = [{ a: [10, -30] as [number, number], b: [10, 30] as [number, number], n: [1, 0] as [number, number], along: 0 }], r = gutters(kerbs, [tree('linden', 12)], grid, 0.06), n = r.length / GUTTER_EACH;
        expect(n).toBeGreaterThan(3);
        for (let i = 0; i < n; i++) {
            const [x, z, yaw, , , y, hue] = r.subarray(i * GUTTER_EACH);
            expect(x).toBeCloseTo(10); expect(Math.abs(z! - 10)).toBeLessThan(9); expect(y).toBeCloseTo(0.06); expect(hue).toBe(colourOf(12, 10));
            // (its back, -z, to the kerb)
            expect(-Math.sin(yaw!)).toBeCloseTo(1);
        }
        // (an oak's are its own brown)
        expect(gutters(kerbs, [tree('oak', 12)], grid, 0.06)[6]).toBe(TURNED.length - 1);
        expect(gutters(kerbs, [tree('pine', 12)], grid, 0.06).length).toBe(0);
    });
    it('are there all winter, and gone in May', () => {
        const at = (d: string) => blown(seasonOf(d));
        expect(at('2026-09-10')).toBe(0); expect(at('2026-11-20')).toBeGreaterThan(0.9); expect(at('2027-01-20')).toBeGreaterThan(0.7); expect(at('2027-05-10')).toBe(0);
    });
});
