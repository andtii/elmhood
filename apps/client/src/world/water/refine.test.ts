import { expect, it } from 'vitest';
import { subdivide, type WaterTriangles } from './refine.ts';

it('keeps the outline, winding and shared side when cutting a town polygon beside a light cell', () => {
    const cuts = (x: number, z: number, eye = Infinity) => {
        let area = 0, longest = 0;
        const edge = new Set<number>();
        const sink: WaterTriangles = { face(ax, az, bx, bz, cx, cz) {
            area += (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
            longest = Math.max(longest, Math.hypot(ax - bx, az - bz), Math.hypot(bx - cx, bz - cz), Math.hypot(cx - ax, cz - az));
            if (ax === 0) edge.add(az);
            if (bx === 0) edge.add(bz);
            if (cx === 0) edge.add(cz);
        } };
        subdivide(sink, 2, 0, 0, 0, 10, x, z, 136.38, eye, 2);
        expect(area).toBeCloseTo(-10 * x);
        expect(longest).toBeLessThanOrEqual(Math.SQRT2);
        return edge;
    };
    expect(cuts(-10, 0)).toEqual(cuts(40, 4));
    expect(cuts(-10, 0, 0)).toEqual(cuts(40, 4, 0));
    expect(cuts(-10, 0, 0).size).toBeGreaterThan(cuts(-10, 0).size);
});
