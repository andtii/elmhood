import { expect, test } from 'vitest';
import { calm, fearful, pulse, type Fear } from './danger.ts';

const run = (f: Fear, dist: number | null, s: number) => { let n = 0; for (let i = 0; i < s * 60; i++) if (fearful(f, dist, 1 / 60)) n++; return n; };
test('the nearer it is the more one fears it, and the faster the heart beats', () => {
    const far = calm(), mid = calm(), near = calm(), a = run(far, 45, 10), b = run(mid, 20, 10), c = run(near, 3, 10);
    expect(far.k).toBeLessThan(0.1); expect(mid.k).toBeGreaterThan(0.3); expect(near.k).toBeGreaterThan(0.95);
    expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b + 5); expect(pulse(1)).toBeLessThan(0.45); expect(near.near).toBe(3);
});
test('it takes hold quicker than it lets go, and then it is all over', () => {
    const f = calm(); run(f, 3, 0.5); expect(f.k).toBeGreaterThan(0.8); run(f, null, 0.5); expect(f.k).toBeGreaterThan(0.4);
    run(f, null, 8); expect(f.k).toBe(0); expect(run(f, null, 5)).toBe(0); expect(f.beat).toBeLessThan(0.01);
});
