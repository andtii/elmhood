// What has been mended in the streets (mends.ts).
import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { layMends } from './layMends.ts';
import { crackPieces, mendPieces, mendsOf, type MendedStreet } from './mends.ts';

const street: MendedStreet = { pts: [[2, 50], [600, 50]], width: 6, edge: 'w1:0' }, on = (p: XZ) => Math.abs(p[1] - 50) < 2.95;
/** Ground with a fold every 5 m. */
const g = { step: 5, n: 121, origin: [0, 0] as XZ, heights: Array.from({ length: 121 * 121 }, (_, i) => 10 + ((i * 7) % 11) * 0.06) } as GenTile['terrain'][0];

describe('what has been mended in a street', () => {
    it('is there every so often, the same each time, and of every kind', () => {
        const covers = [100, 142, 184, 226, 268].map((x) => ({ p: [x, 51] as XZ, t: [1, 0] as XZ })), a = mendsOf(street, covers, on);
        expect(a).toEqual(mendsOf(street, covers, on));
        expect(new Set(a.mends.map((m) => m.k))).toEqual(new Set(['cut', 'lane', 'cover']));
        expect(a.mends.length).toBeGreaterThan(8);
        expect(a.mends.length).toBeLessThan(60);
        expect(a.cracks.length).toBeGreaterThan(2);
    });
    it('lies in the street, no piece over another', () => {
        const { mends, cracks } = mendsOf(street, [], on);
        for (const m of mends) expect(Math.abs(m.p[1] - 50) + m.hv).toBeLessThan(2.95);
        for (const c of cracks) for (const p of c.pts) expect(Math.abs(p[1] - 50)).toBeLessThan(2.95);
        for (const [i, m] of mends.entries()) for (const o of mends.slice(i + 1)) expect(Math.abs(m.p[0] - o.p[0]) > m.hu + o.hu || Math.abs(m.p[1] - o.p[1]) > m.hv + o.hv).toBe(true);
    });
    it('keeps to one side of a painted middle line, and off what is not free', () => {
        for (const m of mendsOf({ ...street, width: 8, lined: true }, [], () => true).mends) expect(Math.abs(m.p[1] - 50)).toBeGreaterThanOrEqual(m.hv);
        for (const m of mendsOf(street, [], (p) => on(p) && p[0] > 300).mends) expect(m.p[0] - m.hu).toBeGreaterThan(300);
    });
    it('out in the country is never dug across, but cracked and laid anew in long pieces', () => {
        const { mends, cracks } = mendsOf({ ...street, country: true }, [], on);
        expect(new Set(mends.map((m) => m.k))).toEqual(new Set(['lane']));
        expect(cracks.length).toBeGreaterThan(mends.length);
        for (const m of mends) expect(m.hu).toBeGreaterThan(m.hv);
    });
    it('lies on the ground at every fold, just over the asphalt', () => {
        const b = new SurfaceBuilder();
        layMends(g, [{ ...street, asphalt: tint('#8f8b86') }], [], b, (_x, z) => Math.abs(z - 50) - 3, on);
        expect(b.triangles).toBeGreaterThan(50);
        for (let i = 0; i < b.vertices; i++) expect(b.pos[i * 3 + 1]! - sampleGrid(g, b.pos[i * 3]!, b.pos[i * 3 + 2]!)).toBeCloseTo(0.0625, 3);
    });
    it('cracks are crooked in the small, thin, and end in nothing', () => {
        const pts = Array.from({ length: 14 }, (_, i): [number, number] => [i * 0.45, 0]), all = crackPieces({ pts });
        expect(all).toEqual(crackPieces({ pts }));
        // (three pieces a step, and a side crack of five)
        expect(all.length).toBe(13 * 3 + 5);
        const wide = (q: number[][], i: number, j: number) => Math.hypot(q[i]![0]! - q[j]![0]!, q[i]![2]! - q[j]![2]!), ends = all.map((q) => wide(q, 0, 1));
        expect(Math.max(...ends)).toBeLessThan(0.02); expect(ends[0]).toBeLessThan(0.003);
        expect(new Set(all.slice(0, 39).map((q) => q[0]![2]!.toFixed(3))).size).toBeGreaterThan(20);
        expect(crackPieces({ pts: pts.slice(0, 6) })).toHaveLength(15);
    });
    it('are most of them old and nearly as grey as the street, some new and dark, their sides not quite true', () => {
        const all = Array.from({ length: 40 }, (_, i) => mendsOf({ ...street, edge: `w${i}:0` }, [], on).mends).flat(), old = all.filter((m) => m.old);
        expect(all.length).toBeGreaterThan(60);
        expect(old.length / all.length).toBeGreaterThan(0.6); expect(old.length / all.length).toBeLessThan(0.88);
        for (const m of all) { if (m.old) expect(m.dark).toBeLessThan(0.33); else expect(m.dark).toBeGreaterThan(0.4); }
        // an old one has no joint of tar, a new one has; and none goes outside what it was laid out as
        for (const m of all) {
            const parts = mendPieces(m);
            expect(parts.filter((q) => q.new === undefined).length).toBe(m.old ? 0 : 4);
            for (const [x, , z] of parts.flatMap((q) => q.poly)) { const dx = x! - m.p[0], dz = z! - m.p[1]; expect(Math.abs(dx * m.t[0] + dz * m.t[1])).toBeLessThan(m.hu + 1e-6); expect(Math.abs(dz * m.t[0] - dx * m.t[1])).toBeLessThan(m.hv + 1e-6); }
        }
        expect(new Set(all.map((m) => { const [a, b] = mendPieces(m)[0]!.poly; return Math.hypot(a![0]! - b![0]!, a![2]! - b![2]!).toFixed(3); })).size).toBeGreaterThan(all.length * 0.8);
    });
});
