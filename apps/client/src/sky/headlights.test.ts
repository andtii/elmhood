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
it('it reaches as far as it says, faces up, and is the same to both sides', () => {
    const g = longBeamGeometry(nose), p = g.getAttribute('position'), ix = [...g.index!.array]; g.computeBoundingBox();
    expect(-g.boundingBox!.min.z).toBeCloseTo(far);
    expect(ix.length / 3).toBe(40);
    const at = (i: number, side: number) => `${(p.getX(i) * side || 0).toFixed(3)},${p.getZ(i).toFixed(3)}`, pieces = (side: number) => new Set(Array.from({ length: 40 }, (_, k) => ix.slice(k * 3, k * 3 + 3).map((i) => at(i, side)).sort().join(' ')));
    expect(pieces(-1)).toEqual(pieces(1));
    for (let k = 0; k < 40; k++) {
        const [a, b, c] = ix.slice(k * 3, k * 3 + 3) as [number, number, number];
        expect((p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))).toBeGreaterThan(0);
    }
});
