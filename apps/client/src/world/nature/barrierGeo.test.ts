// Fences along gardens as they were seen (barrierGeo.ts): iron bars, what they stand on and between.
import { describe, expect, it } from 'vitest';
import { BARS_GAP, BARS_U, NET_GAP, NET_U, addBarriers, type Barrier } from './barrierGeo.ts';
import { Geo } from './geo.ts';

const flat = { step: 5, n: 11, origin: [-10, -10] as [number, number], heights: Array.from({ length: 121 }, () => 2) };
const made = (o: Partial<Barrier>) => {
    const g = new Geo(), col = { v: [] as number[], i: [] as number[] };
    addBarriers(flat, [{ id: 'f', kind: 'fence', h: 1, pts: [[0, 0], [12, 0]], ...o }], new Geo(), g, col);
    const at = Array.from({ length: g.count }, (_, i) => ({ x: g.pos[3 * i]!, y: g.pos[3 * i + 1]!, z: g.pos[3 * i + 2]!, u: g.uv[2 * i]! }));
    return { g, col, at, bars: at.filter((p) => p.u >= BARS_U), rest: at.filter((p) => p.u < BARS_U) };
};

describe('an iron fence', () => {
    it('is panes for the material to cut into bars, whole ones from piece to piece, with fewer triangles than one of boards', () => {
        const { bars, rest, g } = made({ type: 'iron' });
        expect(bars).toHaveLength(4 * 8);
        expect([Math.min(...bars.map((p) => p.y)), Math.max(...bars.map((p) => p.y))]).toEqual([2, 3]);
        for (const p of bars) expect(Math.abs((p.u - BARS_U) / BARS_GAP - Math.round((p.u - BARS_U) / BARS_GAP))).toBeLessThan(1e-6);
        // (nothing else is taken for bars)
        expect(Math.max(...rest.map((p) => p.u))).toBeLessThan(BARS_U - 0.5);
        expect(g.idx.length).toBeLessThan(made({}).g.idx.length);
        expect(made({}).bars).toHaveLength(0);
    });
    it('stands on its wall, as high together as was seen, and is solid from the ground', () => {
        const { bars, at, col } = made({ type: 'iron', on: { wall: 0.4 } });
        expect(Math.min(...bars.map((p) => p.y))).toBeCloseTo(2.43, 5);
        expect(Math.max(...at.map((p) => p.y))).toBeCloseTo(3, 5);
        const ys = col.v.filter((_, i) => i % 3 === 1);
        expect([Math.min(...ys) < 2, Math.max(...ys)]).toEqual([true, 3]);
    });
    it('stands between pillars, and so may one of boards', () => {
        for (const type of ['iron', undefined]) {
            const wide = made({ type, pillars: '#8d8f90' }).at.filter((p) => Math.abs(p.z) > 0.12);
            expect(new Set(wide.map((p) => Math.round(p.x / 3))).size).toBe(5);
            expect(Math.max(...wide.map((p) => p.y))).toBeCloseTo(3.08, 5);
        }
    });
});

describe('a fence of wire netting', () => {
    it('is panes for the material to cut into wires, their height in them, on thin posts', () => {
        const { at } = made({ type: 'net', on: { wall: 0.4 } }), net = at.filter((p) => p.u <= NET_U);
        expect(net).toHaveLength(4 * 8);
        expect([Math.min(...net.map((p) => p.y)), Math.max(...net.map((p) => p.y))].map((v) => Math.round(v * 100) / 100)).toEqual([2.43, 3]);
        for (const p of net) expect(Math.abs((NET_U - p.u) / NET_GAP - Math.round((NET_U - p.u) / NET_GAP))).toBeLessThan(1e-6);
        expect(at.filter((p) => p.u >= BARS_U)).toHaveLength(0);
    });
});
