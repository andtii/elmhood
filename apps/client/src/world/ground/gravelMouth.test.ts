// Where gravel meets asphalt: a ragged edge, on the asphalt alone, and no paint on the gravel.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { SurfaceBuilder } from './builder.ts';
import { Field } from './field.ts';
import { fringe, mouthsOf } from './gravelMouth.ts';
import { buildRoads } from './roads.ts';
import { SURF } from './surf.ts';

/** Asphalt over x 10..50, z 10..50, gravel in its part north of z = 30. */
const place = () => {
    const f = new Field(0, 0, 60, () => true, 0), g = new Field(0, 0, 60, () => true, 0);
    f.stampPolygon([[10, 10], [50, 10], [50, 50], [10, 50]], undefined, 0); g.stampPolygon([[5, 5], [55, 5], [55, 30.4], [5, 30.4]], undefined, 0);
    return { f, kinds: [{ kind: 1, at: g.d }] };
};

describe('where gravel meets asphalt', () => {
    it('is found all along, the way out over the asphalt', () => {
        const { f, kinds } = place(), m = mouthsOf(f, kinds);
        expect(m.length).toBeGreaterThan(36); expect(m.length).toBeLessThan(42);
        for (const q of m) { expect(q.a[1]).toBeCloseTo(30.4, 1); expect(q.out[1]).toBeCloseTo(1, 3); }
        expect(mouthsOf(f, undefined)).toEqual([]);
        // (none where stone lies)
        expect(mouthsOf(f, [...kinds, { kind: 2, at: new Float32Array(kinds[0]!.at.length).fill(-1) }])).toEqual([]);
    });
    it('the fringe hangs together, and nothing lies far out or where it may not', () => {
        const { f, kinds } = place(), on = (x: number) => x < 40, all = mouthsOf(f, kinds).map((m) => fringe(m, on)), teeth = all.flat();
        expect(teeth.length).toBeGreaterThan(70);
        for (const p of teeth) for (const [x, , z] of p) { expect(z).toBeGreaterThan(30.3); expect(z).toBeLessThan(30.9); expect(x).toBeLessThan(40.3); }
        // each tooth begins as wide as the one before it ends
        const ends = new Map<string, number>();
        for (const [, q, q1] of teeth.map((p) => p as [number[], number[], number[], number[]])) for (const e of [q, q1]) { const k = e[0]!.toFixed(3), was = ends.get(k); if (was !== undefined) expect(e[2]).toBeCloseTo(was, 2); ends.set(k, e[2]!); }
        expect(fringe(mouthsOf(f, kinds)[0]!, on)).toEqual(all[0]);
    });
    it('has no give-way triangles on it in Diö, where Gemlagatan comes out', () => {
        const { t, streets } = loadedTile(resolve(process.cwd(), '../..'), '+21_+39')!, marks = new SurfaceBuilder(), by = streets!.paint.filter((p) => p.k === 'yield' && Math.hypot(p.p[0] - 5376.6, p.p[1] + 9975.3) < 12) as { p: [number, number] }[];
        buildRoads(t, new SurfaceBuilder(), marks, streets);
        expect(by.length).toBeGreaterThan(0);
        for (const { p } of by) for (let i = 0; i < marks.pos.length / 3; i++) if (Math.abs(marks.srf[i * 3]! - SURF.paint) < 0.1) expect(Math.hypot(marks.pos[i * 3]! - p[0], marks.pos[i * 3 + 2]! - p[1]) > 0.6).toBe(true);
    });
});
