// Fences along gardens as they were seen (barrierGeo.ts): iron bars, what they stand on and between.
import { describe, expect, it } from 'vitest';
import { Ray, Vector3 } from 'three';
import { BARS_GAP, BOARD, BOARDS_U, BARS_U, NET_GAP, NET_U, PICKETS_GAP, PICKETS_U, WOOD_U, addBarriers, type Barrier } from './barrierGeo.ts';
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
        expect(g.idx.length).toBeLessThan(made({ type: 'boards' }).g.idx.length);
        // (nor is a board, and all timber says it is)
        for (const p of made({ type: 'boards' }).bars) expect(p.u).toBeGreaterThanOrEqual(BOARDS_U);
        expect(Math.max(...made({ type: 'boards' }).rest.map((p) => p.u))).toBeLessThan(BARS_U - 0.5);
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

describe('a wooden fence', () => {
    it('is panes for the material to cut into pickets, one before the rails on each side', () => {
        const { bars, at, g } = made({});
        expect(bars).toHaveLength(4 * 8);
        for (const p of bars) { expect(p.u).toBeGreaterThanOrEqual(PICKETS_U); expect(p.u).toBeLessThan(BOARDS_U - 0.5); expect(Math.abs(p.z)).toBeCloseTo(0.03, 6); expect(Math.abs((p.u - PICKETS_U) / PICKETS_GAP - Math.round((p.u - PICKETS_U) / PICKETS_GAP))).toBeLessThan(1e-6); }
        // (iron bars end long before they begin; the rails lie between the two panes)
        expect(BARS_U + 4).toBeLessThan(PICKETS_U);
        expect(at.filter((p) => p.u < BARS_U && Math.abs(p.z) < 0.03).length).toBeGreaterThan(0);
        expect(g.idx.length).toBeLessThan(made({ type: 'boards' }).g.idx.length);
    });
    it('says of its posts and rails that they are timber, no wider than they are, but not of iron ones', () => {
        for (const p of made({ type: 'rails' }).at) { expect(p.u).toBeGreaterThanOrEqual(WOOD_U); expect(p.u).toBeLessThanOrEqual(WOOD_U + 0.15); }
        for (const p of made({ type: 'iron' }).rest) expect(p.u).toBe(0);
    });
    it('is closed when it is said to be, and when it is high; as solid as before', () => {
        for (const o of [{ type: 'boards' }, { h: 1.8 }]) {
            const { bars } = made(o);
            expect(bars).toHaveLength(4 * 8);
            for (const p of bars) { expect(p.u).toBeGreaterThanOrEqual(BOARDS_U); expect(Math.abs((p.u - BOARDS_U) / BOARD - Math.round((p.u - BOARDS_U) / BOARD))).toBeLessThan(1e-6); }
        }
        expect(made({}).col).toEqual(made({ type: 'boards' }).col);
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

describe('fences and walls', () => {
    /** The way from `eye` along `way` to the nearest face turned towards it (what is drawn there); Infinity: past it all. */
    const seen = (g: Geo, eye: Vector3, way: Vector3) => {
        const ray = new Ray(eye, way), p = (i: number) => new Vector3().fromArray(g.pos, g.idx[i]! * 3), hit = new Vector3();
        let near = Infinity;
        for (let i = 0; i < g.idx.length; i += 3) if (ray.intersectTriangle(p(i), p(i + 1), p(i + 2), true, hit)) near = Math.min(near, hit.distanceTo(eye));
        return near;
    };
    it('are without the faces nobody sees, and look whole from the street, along them and from above', () => {
        for (const o of [{ type: 'boards' }, { h: 1.8 }, { type: 'rails' }, { material: 'metal' }, { type: 'boards', on: { wall: 0.4 } }, { kind: 'wall' }, { kind: 'wall', material: 'wood' }, { kind: 'wall', h: 2 }, { kind: 'retaining_wall' }] as Partial<Barrier>[]) {
            const { g } = made({ pts: [[0, 0], [7, 0], [7, 5]], ...o }), h = o.h ?? 1;
            // what is seen from the front of a face is never the back of another: nothing lies behind a hole
            for (const eye of [new Vector3(3, 3.7, 6), new Vector3(-4, 3.7, 0.3), new Vector3(10, 3.6, 2), new Vector3(3, 6, -5), new Vector3(7, 3.5, 9), new Vector3(12, 3.7, -4)])
                for (let x = -0.3; x <= 7.4; x += 0.11) for (const y of [2.02, 2 + h * 0.3, 2 + h * 0.5, 2 + h - 0.02, 2 + h + 0.03]) for (const z of [0, x < 6.9 ? 0.02 : 2.5]) {
                    const way = new Vector3(x, y, z).sub(eye).normalize(), front = seen(g, eye, way), back = new Ray(eye, way);
                    const p = (i: number) => new Vector3().fromArray(g.pos, g.idx[i]! * 3), hit = new Vector3();
                    let first = Infinity;
                    for (let i = 0; i < g.idx.length; i += 3) if (back.intersectTriangle(p(i + 2), p(i + 1), p(i), true, hit) && hit.y > 2) first = Math.min(first, hit.distanceTo(eye));
                    if (first < Infinity) expect(first, `${JSON.stringify(o)} from ${eye.toArray()} to ${x} ${y} ${z}`).toBeGreaterThan(front - 1e-4);
                }
        }
    }, 60_000);
});
