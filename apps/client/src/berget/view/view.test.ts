import { expect, test } from 'vitest';
import { SphereGeometry } from 'three';
import { coarse } from './coarse.ts';

test('a coarse copy has few triangles, the same size, and faces out', () => {
    const g = new SphereGeometry(2, 60, 40), c = coarse(g, 0.25), n = c.index!.count / 3, p = c.getAttribute('position'), N = c.getAttribute('normal');
    expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(g.index!.count / 3 / 8); expect(c.boundingSphere!.radius).toBeGreaterThan(1.75);
    let out = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * N.getX(i) + p.getY(i) * N.getY(i) + p.getZ(i) * N.getZ(i) > 0) out++;
    expect(out).toBe(p.count);
});
