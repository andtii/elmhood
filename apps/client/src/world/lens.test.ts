// A signal's lens and the hood over it (lens.ts): the lens faces its way with its middle where it was put, and the hood leaves the way in under it free.
import { expect, it } from 'vitest';
import { hood, lens } from './lens.ts';
import { Geo, hex } from './nature/geo.ts';

it('a lens is a square about its lamp, its corners told apart, seen from the front', () => {
    const g = new Geo();
    lens(g, 1, 2, 0.5, 0.1);
    const p = g.geometry().getAttribute('position'), uv = g.geometry().getAttribute('uv');
    expect(p.count).toBe(4);
    for (let i = 0; i < 4; i++) { expect(p.getX(i)).toBeCloseTo(1 + uv.getX(i) * 0.1, 5); expect(p.getY(i)).toBeCloseTo(2 + uv.getY(i) * 0.1, 5); expect(p.getZ(i)).toBe(0.5); }
    // counter-clockwise from the front
    const [a, b, c] = g.idx as [number, number, number];
    expect((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a))).toBeGreaterThan(0);
});
it('a hood is over its lamp, never before it', () => {
    const g = new Geo();
    hood(g, 0, 2, 0.1, 0.3, 0.12, hex('#000000'));
    for (let i = 0; i < g.pos.length; i += 3) { expect(g.pos[i + 1]!).toBeGreaterThanOrEqual(2 - 1e-9); expect(Math.hypot(g.pos[i]!, g.pos[i + 1]! - 2)).toBeCloseTo(0.12, 6); }
});
