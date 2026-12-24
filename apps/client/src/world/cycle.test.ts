// The bicycles: on the ground, as wide and long as a bicycle, and light where many stand in a row.
import { describe, expect, it } from 'vitest';
import { Color, Vector3 } from 'three';
import { PAINTS } from '../bikes/store.ts';
import { LAMPS } from './cycle.ts';
import { Geo } from './nature/geo.ts';
import { bicycle } from '../townsfolk/company.ts';

describe('a bicycle', () => {
    it('stands on the ground, and is few triangles in a rack', () => {
        for (const [detail, most] of [[false, 330], [true, 1100]] as const) {
            const g = bicycle('#fff', detail), p = g.getAttribute('position');
            g.computeBoundingBox();
            const { min, max } = g.boundingBox!;
            expect(min.y).toBeGreaterThan(-0.03); expect(min.y).toBeLessThan(0.02);
            expect(max.y).toBeGreaterThan(0.9); expect(max.y).toBeLessThan(1.05);
            expect(max.z - min.z).toBeGreaterThan(1.6); expect(max.z - min.z).toBeLessThan(1.75);
            expect(max.x - min.x).toBeLessThan(0.65);
            expect([...p.array].every(Number.isFinite)).toBe(true);
            expect(p.count / 3).toBeLessThan(most);
        }
    });
    it('has only its painted parts white, for a colour of its own: not the spokes, the tyres or the lamps', () => {
        const c = bicycle('#fff', false).getAttribute('color'), n = c.count;
        let white = 0;
        for (let i = 0; i < n; i++) { if (c.getY(i) > 0.99) white++; else expect(c.getY(i)).toBeLessThan(0.9); }
        expect(white / n).toBeGreaterThan(0.1); expect(white / n).toBeLessThan(0.4);
    });
});
it('no paint of a bicycle is taken for a reflector, and both its lamps are', () => {
    // (REFLECTOR, in the shader)
    const shines = (c: string) => { const { r, g } = new Color(c); return g >= 0.7 || (r >= 0.3 && g <= 0.05); };
    for (const c of PAINTS) expect(shines(c)).toBe(false);
    expect([LAMPS.front, LAMPS.rear].every(shines)).toBe(true);
    expect(shines('#23262b') || shines('#9aa0a6')).toBe(false);
});
describe('a bent tube', () => {
    it('is whole at its bends, as thick there as elsewhere, and turned outwards', () => {
        const g = new Geo(), n = 5;
        g.pipe([[0, 0, 0], [0, 1, 0], [0, 1, 1]], [1, 0, 0], 0.1, n, new Color('red'));
        expect(g.count).toBe(3 * (n + 1));
        for (const i of g.idx) expect(i).toBeLessThan(g.count);
        const at = (i: number) => new Vector3(g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!);
        for (let k = 0; k <= n; k++) { const p = at(k); expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.1); const q = at(n + 1 + k); expect(Math.hypot(q.x, q.z)).toBeCloseTo(0.1); expect(Math.hypot(q.x, q.y - 1)).toBeCloseTo(0.1); }
        for (let t = 0; t < g.idx.length; t += 3) {
            const [a, b, c] = [0, 1, 2].map((j) => at(g.idx[t + j]!)) as [Vector3, Vector3, Vector3], out = new Vector3(...[0, 1, 2].map((j) => g.nor[g.idx[t]! * 3 + j]!) as [number, number, number]);
            expect(b.sub(a).cross(c.sub(a)).dot(out)).toBeGreaterThan(0);
        }
    });
});
