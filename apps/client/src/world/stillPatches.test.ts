import { describe, expect, it } from 'vitest';
import { MOST_STILL, StillPatches, under, UNDER, type Patch } from './stillPatches.ts';

const at = (x: number, z: number) => under('bench', x, 0, z, 0)!;
const row = (n: number, x: number, z: number): Patch[] => Array.from({ length: n }, (_, i) => at(x + i, z));

describe('the patches under what stands still', () => {
    it('are the nearest ones, nearest first', () => {
        const s = new StillPatches();
        s.put('a', row(200, 0, 0)); s.put('b', row(5, 0, 3)); s.put('far', row(50, 500, 0));
        const l = s.near(0, 0, 30);
        expect(l.length).toBe(34 + 5);
        for (let i = 1; i < l.length; i++) expect(Math.hypot(l[i]!.x, l[i]!.z)).toBeGreaterThanOrEqual(Math.hypot(l[i - 1]!.x, l[i - 1]!.z));
        expect(s.near(0, 0, 300).length).toBe(39);     // (nobody has moved: not looked for again)
        const all = s.near(10, 0, 300);
        expect(all.length).toBe(MOST_STILL);
        const farthest = Math.hypot(all.at(-1)!.x - 10, all.at(-1)!.z);
        expect([...row(200, 0, 0), ...row(5, 0, 3)].filter((p) => Math.hypot(p.x - 10, p.z) < farthest - 1e-9).length).toBeLessThan(MOST_STILL);
    });
    it('go when what stood there goes, and come at once', () => {
        const s = new StillPatches();
        s.put('a', row(3, 0, 0));
        expect(s.near(0, 0, 30).length).toBe(3);
        s.put('a', row(2, 0, 0));
        expect(s.near(0, 0, 30).length).toBe(2);
        s.put('b', [at(1, 1)]); s.drop('a');
        expect(s.near(0, 0, 30)).toEqual([at(1, 1)]);
        s.put('b', []);
        expect(s.near(0, 0, 30).length).toBe(0);
    });
    it('are no larger than what stands there, and none is under what has no foot', () => {
        for (const [wide, long, dark, fade] of Object.values(UNDER)) { expect(Math.max(wide, long)).toBeLessThan(0.95); expect(dark).toBeLessThan(0.6); expect(fade).toBeLessThanOrEqual(0.35); }
        expect(under('shelter', 0, 0, 0, 0)).toBeNull();
    });
});
