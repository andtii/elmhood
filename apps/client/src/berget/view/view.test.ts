import { show } from './fireworks.ts';
import { expect, test } from 'vitest';
import { SphereGeometry } from 'three';
import { coarse } from './coarse.ts';

test('a coarse copy has few triangles, the same size, and faces out', () => {
    const g = new SphereGeometry(2, 60, 40), c = coarse(g, 0.25), n = c.index!.count / 3, p = c.getAttribute('position'), N = c.getAttribute('normal');
    expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(g.index!.count / 3 / 8); expect(c.boundingSphere!.radius).toBeGreaterThan(1.75);
    let out = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * N.getX(i) + p.getY(i) * N.getY(i) + p.getZ(i) * N.getZ(i) > 0) out++;
    expect(out).toBe(p.count);
});
test('a finish sends its rockets up ahead of who comes through, on both sides, no further than there is room', () => {
    const l = show(14, { x: 100, z: 2000, yaw: Math.PI / 2 }, 20, 98, () => 5);
    expect(l.length).toBe(14); expect(l[0]!.after).toBe(0); expect(l.some((r) => r.z > 2000) && l.some((r) => r.z < 2000)).toBe(true);
    for (const r of l) { expect(r.x).toBeGreaterThan(165); expect(r.x).toBeLessThanOrEqual(198.001); expect(r.y).toBe(5); }
});
