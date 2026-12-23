// What has been mended in the streets (mends.ts).
import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { layMends } from './layMends.ts';
import { mendsOf, type MendedStreet } from './mends.ts';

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
});
