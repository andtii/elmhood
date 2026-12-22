import { expect, it } from 'vitest';
import { paced, placeOn, rounded, sampled, spotAt, type P } from './loop.ts';

const SQUARE: P[] = [[0, 0], [0, -200], [200, -200], [200, 0]];
const ring = (() => { const r = rounded(SQUARE, 2, 40); return [...r, r[0]!]; })();

it('rounds every corner by the radius asked for, and closes', () => {
    const l = sampled(ring, 2), len = 4 * 120 + 2 * Math.PI * 40;
    expect(l.n * 2).toBeCloseTo(len, -1);
    expect([l.x[l.n], l.z[l.n]]).toEqual([l.x[0], l.z[0]]);
    expect(Math.abs(l.yaw[l.n]! - l.yaw[0]!)).toBeCloseTo(2 * Math.PI, 1);
    for (let i = 0; i < l.n; i++) expect(Math.hypot(l.x[i + 1]! - l.x[i]!, l.z[i + 1]! - l.z[i]!)).toBeCloseTo(2, 1);
});

it('goes slower in the bends, and evenly in time', () => {
    const l = paced(sampled(ring, 2), { fast: 14, side: 2, push: 1 }), s = { i: 0, u: 0, v: 0 }, a = { x: 0, z: 0, yaw: 0 }, b = { ...a };
    expect(Math.max(...l.v)).toBeLessThanOrEqual(14);
    expect(Math.min(...l.v)).toBeCloseTo(Math.sqrt(2 * 40), 0);
    placeOn(l, spotAt(l, 0, 0, l.n, s), a);
    for (let t = 0.1; t < l.t[l.n]!; t += 0.1) {
        placeOn(l, spotAt(l, t, 0, l.n, s), b);
        expect(Math.hypot(b.x - a.x, b.z - a.z) / 0.1).toBeCloseTo(s.v, 0);
        Object.assign(a, b);
    }
});

it('stands at its calls', () => {
    const l = paced(sampled(ring, 2, [0, 30, ring.length - 1]), { fast: 14, side: 2, push: 1, calls: { slow: 3, within: 10 } });
    expect(l.marks).toHaveLength(2);
    expect([l.x[l.marks[1]!], l.z[l.marks[1]!]]).toEqual([...ring[30]!]);
    expect(l.marks.map((i) => l.v[i])).toEqual([0, 0]);
    expect(l.v[l.marks[1]! + 4]).toBeLessThanOrEqual(3);
});
