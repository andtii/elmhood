// A trunk's foot: wider at the ground than the trunk, round where it meets it, and turned outwards all round.
import { Color } from 'three';
import { expect, it } from 'vitest';
import { Geo } from './geo.ts';
import { ROOTS_M, roots } from './roots.ts';

it('widens to the ground, and is as wide as the trunk where it meets it', () => {
    const g = new Geo(), c = new Color(1, 1, 1);
    roots(g, [0, 1, 0], 0.3, 0.25, 7, 'scales', c, c, 5);
    const at = (i: number) => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!] as const, far = (y: number) => Array.from({ length: g.count }, (_, i) => at(i)).filter((p) => Math.abs(p[1] - y) < 1e-6).map(([x, , z]) => Math.hypot(x, z));
    for (const r of far(1)) expect(r).toBeCloseTo(0.25);
    for (const r of far(ROOTS_M)) expect(r).toBeCloseTo(0.3 - 0.05 * ROOTS_M);
    expect(Math.max(...far(0.05))).toBeGreaterThan(0.45); expect(Math.max(...far(0.05))).toBeLessThan(0.65);
    // each of its triangles faces out
    for (let k = 0; k < g.idx.length; k += 3) {
        const [a, b, d] = [at(g.idx[k]!), at(g.idx[k + 1]!), at(g.idx[k + 2]!)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
        const nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0];
        expect(nx * (a[0] + b[0] + d[0]) + nz * (a[2] + b[2] + d[2])).toBeGreaterThan(0);
    }
});
it('meets the trunk above it corner by corner, also one that leans', () => {
    const g = new Geo(), c = new Color(1, 1, 1), b = [0.12, 0.9, -0.07] as const, on = (y: number) => [b[0] * (y + 0.3) / 1.2, y, b[2] * (y + 0.3) / 1.2] as [number, number, number];
    roots(g, on(0.9), 0.3, 0.25, 7, 'plates', c, c, 5);
    const last = g.count - 8, first = g.count;
    g.tube(on(0.9), on(4), 0.25, 0.1, 7, c);
    for (let i = 0; i <= 7; i++) for (let q = 0; q < 3; q++) expect(g.pos[(last + i) * 3 + q]!).toBeCloseTo(g.pos[(first + i * 2) * 3 + q]!, 5);
});
