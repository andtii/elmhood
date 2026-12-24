import { expect, it } from 'vitest';
import { LONG, longBeamGeometry, roadAhead } from './headlights.ts';

const nose = 2.2, far = nose + 0.3 + LONG, mid = nose + 0.3 + LONG / 2;
it('a beam lies straight on from the car on a flat road and on an even hill', () => {
    expect(roadAhead(() => 140, nose, 140, 0, [9, 9])).toEqual([0, 0]);
    const hill = roadAhead((d) => 140 + 0.08 * d, nose, 140, Math.atan(0.08), [9, 9]);
    for (const v of hill) expect(v).toBeCloseTo(0);
});
it('it goes with a road that turns up or down ahead, but not over a bank or into a ditch, and is straight where nothing is known', () => {
    const up = roadAhead((d) => 140 + 0.0006 * d * d, nose, 140, 0, [0, 0]);
    expect(up[0]).toBeCloseTo(0.0006 * mid * mid); expect(up[1]).toBeCloseTo(0.0006 * far * far);
    const bank = roadAhead(() => 150, nose, 140, 0, [0, 0]), ditch = roadAhead(() => 130, nose, 140, 0, [0, 0]);
    expect(bank[1]).toBeLessThan(1.5); expect(ditch[1]).toBeGreaterThan(-1.5);
    expect(roadAhead(() => null, nose, 140, 0.1, [5, 5])).toEqual([0, 0]);
});
it('it reaches as far as it says, ten triangles in all', () => {
    const g = longBeamGeometry(nose); g.computeBoundingBox();
    expect(-g.boundingBox!.min.z).toBeCloseTo(far);
    expect(g.index!.count).toBe(30);
});
