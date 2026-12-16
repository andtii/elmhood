// The town-kit's houses drawn whole from a tile's data: the villa and the plain block.
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { MeshBuilder, buildHouse, drawBlock, makeSite, willysSign, type FlatBlock, type GenBuilding, type XZ } from '@elmhood/town-kit';

const BASE = 140, c = new Color('#888888');
const ring: XZ[] = [[95, -54], [105, -54], [105, -46], [95, -46]];
const gen = {
    id: 'w1', kind: 'house', footprint: ring, holes: [], base: BASE, height: 3, levels: 1, area: 80,
    roof: { shape: 'gabled', height: 2 }, obb: { cx: 100, cz: -50, len: 10, wid: 8, angle: 0 },
} as unknown as GenBuilding;

function top(p: ArrayLike<number>) {
    let hi = -Infinity;
    for (let i = 1; i < p.length; i += 3) hi = Math.max(hi, p[i]);
    return hi;
}

describe('a villa', () => {
    it('has a chimney over its ridge, a shed none', () => {
        const heights = [false, true].map((plain) => {
            const h = buildHouse(gen, [100, -30], { wall: '#eeede7', roof: '#4a4d50', plain });
            const y = top(h.mesh.geometry.getAttribute('position').array);
            h.dispose();
            return y;
        });
        expect(heights[0]).toBeCloseTo(BASE + 3 + 2 + 0.7);
        expect(heights[1]).toBeLessThan(BASE + 3 + 2 + 0.5);
    });
});

describe('a plain block', () => {
    const block: FlatBlock = {
        top: 6.5, storey: 2.9, walls: 'brick', wall: c, plinth: c, frame: c, door: c, roof: c, fascia: c, doors: [[100, -46, 1.2]], win: [1.2, 1.3, 2.9],
    };
    const draw = (o: FlatBlock) => {
        const s = makeSite(gen, () => BASE);
        drawBlock(s, o);
        return s.m as MeshBuilder;
    };

    it('stands as high as it is given, with its roof on', () => {
        const y = top(draw(block).pos);
        expect(y).toBeGreaterThanOrEqual(BASE + 6.5);
        expect(y).toBeLessThan(BASE + 7.2);
    });

    it('has a row of windows for each storey there is room for', () => {
        expect(draw(block).triangles).toBeGreaterThan(draw({ ...block, storey: 9 }).triangles);
    });
});

it("Willy:s' sign stays within its board, however wide", () => {
    for (const [w, h] of [[400, 100], [100, 100]]) {
        let x = 0, y = 0, k = 1;
        const c2d = new Proxy({}, {
            get: (_, name) => name === 'translate' ? (a: number, b: number) => { x = a; y = b; } : name === 'scale' ? (a: number) => { k = a; } : () => {},
            set: () => true,
        }) as CanvasRenderingContext2D;
        willysSign().draw!(c2d, w, h);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + 100 * k).toBeLessThanOrEqual(w);
        expect(y + 24 * k).toBeLessThanOrEqual(h);
    }
});
