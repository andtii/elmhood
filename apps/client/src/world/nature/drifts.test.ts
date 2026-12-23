// @vitest-environment happy-dom
// The snow round a trunk: a hollow close to it, a rim, and out into the ground without an edge; one for each tree, as large as its trunk asks.
import type { GenTile } from '@elmhood/town-kit';
import { expect, it, vi } from 'vitest';
vi.mock('../ground/textures.ts', () => ({ snowTexture: () => null }));   // (it is painted on a canvas)
import { drift, driftsOf, inSnow, sunk } from './drifts.ts';
import type { TreeInst } from './placement.ts';

it('a drift is lower by the trunk than at its rim, goes under the snow at its edge, and is few triangles', () => {
    const g = drift(), p = g.getAttribute('position'), n = g.getAttribute('normal'), at = Array.from({ length: p.count }, (_, i) => ({ d: Math.hypot(p.getX(i), p.getZ(i)), y: p.getY(i), up: n.getY(i) }));
    const by = at.filter((q) => q.d < 0.3), rim = at.filter((q) => q.d > 0.5 && q.d < 0.85), edge = at.filter((q) => q.d > 1.2);
    expect(Math.max(...by.map((q) => q.y))).toBeLessThan(Math.min(...rim.map((q) => q.y)));
    expect(edge.every((q) => q.y < 0 && q.up === 1)).toBe(true);
    expect(at.every((q) => q.up > 0.75)).toBe(true);   // (steeper, and the snow would leave it)
    expect(g.index!.count / 3).toBeLessThan(80);
});
it('every tree has one, larger round a thicker trunk', () => {
    const tree = (s: number): TreeInst => ({ sp: 'pine', x: s * 10, y: 0, z: 3, yaw: 0, s, sy: s, hsl: [0, 0, 0] }), [a, b] = driftsOf([tree(0.8), tree(1.5)]);
    expect(b!.s).toBeGreaterThan(a!.s); expect([a!.x, a!.z]).toEqual([8, 3]);
});
it('a tree standing in paving has none', () => {
    const areas = [{ id: 'a', kind: 'paved', ring: [[0, 0], [10, 0], [10, 10], [0, 10]] }, { id: 'b', kind: 'forest', ring: [[20, 0], [30, 0], [30, 10], [20, 10]] }] as unknown as GenTile['areas'];
    expect(inSnow({ areas }, [{ x: 5, z: 5 }, { x: 25, z: 5 }, { x: 15, z: 5 }]).map((p) => p.x)).toEqual([25, 15]);
});
it('they sink evenly as the snow thaws, and are wholly under the ground before they go', () => {
    expect(sunk(1)).toBe(0);
    for (let c = 1; c > 0.05; c -= 0.05) expect(sunk(c - 0.05)).toBeGreaterThanOrEqual(sunk(c));
    const p = drift().getAttribute('position'), high = Math.max(...Array.from({ length: p.count }, (_, i) => p.getY(i)));
    expect(sunk(0.72)).toBeGreaterThan(high);
});
