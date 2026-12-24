import { describe, expect, it } from 'vitest';
import { drakeGeometry, ducklingGeometry, henGeometry, swanGeometry } from './waterfowlModel.ts';
import { flockIn, fowlPose, newFowlPose, type Flock, type Water } from './waterfowl.ts';

/** A lake whose shore runs north and south at x = `at`, deeper the farther west. */
const lake = (at: number, busy = false): Water => ({ depth: (x) => (x < at ? Math.min(3, (at - x) * 0.12) : -0.5), level: (x) => (x < at + 10 ? 136 : null), busy: () => busy });
const some = (date: string, w = lake(150)) => Array.from({ length: 120 }, (_, i) => flockIn(`c${i}`, 0, 0, date, w)).filter((f): f is Flock => !!f);

describe('a flock on a lake', () => {
    it('is there in about every third cell with room, near the shore, the same every time', () => {
        const all = some('2026-10-20');
        expect(all.length).toBeGreaterThan(25); expect(all.length).toBeLessThan(65);
        expect(some('2026-10-20')).toEqual(all);
        for (const f of all) { expect(f.x).toBeLessThan(140); expect(f.x).toBeGreaterThan(110); expect(f.level).toBe(136); }
        expect(all.some((f) => f.kind === 'swan')).toBe(true); expect(all.some((f) => f.kind === 'mallard')).toBe(true);
    });
    it('is not on land, out on open water, or where the boats go; always by a bathing place', () => {
        expect(some('2026-10-20', lake(-50))).toEqual([]);
        expect(some('2026-10-20', lake(1000))).toEqual([]);
        expect(some('2026-10-20', lake(150, true))).toEqual([]);
        for (let i = 0; i < 30; i++) { const f = flockIn(`b${i}`, 0, 0, '2026-10-20', lake(150), [[130, 120]])!; expect(Math.hypot(f.x - 130, f.z - 120)).toBeLessThan(45); }
    });
    it('has young in early summer, a row of them behind their mother, and none in winter', () => {
        expect(some('2026-12-20').some((f) => f.birds.some((b) => b.young))).toBe(false);
        const m = some('2026-06-20').find((f) => f.kind === 'mallard' && f.birds.some((b) => b.young))!, at = m.birds.map((_, i) => { const o = newFowlPose(); fowlPose(m, i, 1000, o); return o; });
        expect(m.birds[0]!.model).toBe('hen');
        for (let i = 1; i < at.length; i++) expect(Math.hypot(at[i]!.x - at[i - 1]!.x, at[i]!.z - at[i - 1]!.z)).toBeLessThan(1.4);
    });
    it('sees them grow from a third of her size to nearly hers, out of their down on the way', () => {
        const young = (d: string) => some(d).filter((f) => f.kind === 'mallard').flatMap((f) => f.birds.filter((b) => b.young)), mean = (d: string) => { const l = young(d); return l.reduce((s, b) => s + b.size, 0) / l.length; };
        expect(young('2026-05-05')).toEqual([]); expect(young('2026-09-10')).toEqual([]);
        expect(mean('2026-05-28')).toBeLessThan(0.5); expect(mean('2026-06-25')).toBeGreaterThan(mean('2026-05-28') + 0.15); expect(mean('2026-08-15')).toBeGreaterThan(0.85);
        expect(young('2026-05-28').every((b) => b.model === 'duckling')).toBe(true); expect(young('2026-08-15').every((b) => b.model === 'hen')).toBe(true);
    });
    it('swims within its water, slowly and without a jump, ahead, and dips only when it lies still', () => {
        for (const f of some('2026-10-20').slice(0, 12)) f.birds.forEach((_, i) => {
            const a = newFowlPose(), b = newFowlPose();
            let dips = 0;
            for (let t = 5000; t < 5400; t += 0.25) {
                fowlPose(f, i, t, a); fowlPose(f, i, t + 0.25, b);
                expect(Math.hypot(a.x - f.x, a.z - f.z)).toBeLessThan(f.r + 2);
                const dx = b.x - a.x, dz = b.z - a.z, v = Math.hypot(dx, dz) / 0.25;
                expect(v).toBeLessThan(1.6);
                if (v > 0.2) expect(-dx * Math.sin(a.yaw) - dz * Math.cos(a.yaw)).toBeGreaterThan(0);
                if (a.dabble > 0) { dips++; expect(v).toBeLessThan(0.05); }
            }
            if (f.kind === 'swan') expect(dips).toBe(0);
        });
    });
    it('is cheap: they are many at a bathing place', () => {
        const tris = (g: { index: { count: number } | null; attributes: Record<string, { count: number }> }) => (g.index ? g.index.count : g.attributes.position!.count) / 3;
        expect(tris(drakeGeometry() as never)).toBeLessThan(900); expect(tris(henGeometry() as never)).toBeLessThan(900); expect(tris(ducklingGeometry() as never)).toBeLessThan(450); expect(tris(swanGeometry() as never)).toBeLessThan(1100);
    });
});
