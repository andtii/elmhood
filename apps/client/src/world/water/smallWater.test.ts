import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { withPonds } from './tileLevels.ts';
import { OUTSIDE } from './townLakes.ts';
import { streams } from './streams.ts';
import { waterQuads } from './lake.ts';

const grid = (x = 0) => ({ origin: [x, 0] as XZ, n: 5, step: 5, heights: Array<number>(25).fill(100) });
const pond = () => ({
    id: 'test', bounds: { minX: 0, minZ: 0, maxX: 20, maxZ: 20 },
    terrain: [grid()], roads: [], rails: [],
    areas: [{ kind: 'water', ring: [[2, 5], [18, 5], [18, 17], [2, 17]] }],
}) as unknown as GenTile;

describe('small water', () => {
    it('finds the low point between corners and leaves a mapped level alone', () => {
        const t = pond();
        t.terrain[0]!.heights[7] = 99;
        const table = [null];
        expect(withPonds(t, table)).toEqual([99 - OUTSIDE]);
        expect(table).toEqual([null]);
        expect(withPonds(t, [98])).toEqual([98]);
    });

    it('leaves a clipped pond or a crossing path alone', () => {
        const t = pond();
        t.areas[0]!.ring[0]![0] = 0;
        expect(withPonds(t)).toBeUndefined();
        t.areas[0]!.ring[0]![0] = 2;
        t.roads.push({ kind: 'path', width: 1, edge: 'p', pts: [[0, 10], [20, 10]] });
        expect(withPonds(t)).toBeUndefined();
    });

    it('the same narrow current crosses a cell edge downhill, on the ground triangles', () => {
        const wet = (_x: number, z: number) => z === 5;
        const edge = (left: number) => {
            const s = streams(grid(left), 10, wet, (x) => -x)!;
            const at = new Set<number>();
            for (let k = 0; k < s.phase.length; k++) {
                const x = s.position[k * 3]!, y = s.position[k * 3 + 1]!, z = s.position[k * 3 + 2]!;
                expect(Math.abs(z - 5)).toBeLessThan(2.2);
                if (x === 20) { at.add(z); expect(s.phase[k]).toBeGreaterThan(10); }
                expect(y).toBeLessThanOrEqual(100.046);
            }
            return [...at].sort();
        };
        expect(edge(0)).toEqual(edge(20));
        expect(edge(0).length).toBeGreaterThan(1);
        const s = streams(grid(), 10, wet, (x) => x)!;
        expect(Math.min(...s.phase)).toBeCloseTo(2);
        const lake = waterQuads(0, 0, new Float32Array([101]), 1, 10, s);
        expect(lake.position.length).toBe(12 + s.position.length);
        expect(lake.index[6]).toBe(4);
        expect(streams(grid(), 10, () => false, () => 0)).toBeUndefined();
    });
});
