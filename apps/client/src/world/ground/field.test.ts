import { describe, expect, it } from 'vitest';
import { Field } from './field.ts';

const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const field = () => new Field(0, 0, 40, () => true, 3);

describe('Field.closeGaps', () => {
    it('closes the narrow strip between two car parks, and only that', () => {
        const f = field();
        f.stampPolygon(rect(2, 2, 10.4, 30), undefined, 5);
        f.stampPolygon(rect(11.6, 2, 20, 30), undefined, 6);
        expect(f.at(11, 15)).toBeGreaterThan(0);
        const beside = f.at(22, 15);
        f.closeGaps(5);
        expect(f.at(11, 15)).toBeLessThan(0);
        expect(f.at(22, 15)).toBe(beside);
    });
    it('leaves a wide verge, and the verge between a car park and its street', () => {
        const f = field();
        f.stampPolygon(rect(2, 2, 10, 30), undefined, 5);
        f.stampPolygon(rect(15, 2, 20, 30), undefined, 6);
        f.stampPolygon(rect(21.2, 2, 28, 30), undefined, 0);
        f.closeGaps(5);
        expect(f.at(12.5, 15)).toBeGreaterThan(0);
        expect(f.at(20.6, 15)).toBeGreaterThan(0);
    });
});

describe('Field.stampPolygon', () => {
    it('is the distance to the outline, inside negative, whatever the shape', () => {
        const ring: [number, number][] = [[4.3, 6.1], [17, 3], [33.7, 8.2], [30, 8.2], [36, 31.4], [21.5, 22], [12, 34], [12, 20]];
        const hole: [number, number][] = [[16, 10], [23, 10], [20, 17.5]];
        const f = new Field(0, 0, 40, () => true, 3);
        f.stampPolygon(ring, [hole], 1);
        let inside = 0;
        for (let z = 0; z <= 40; z++) for (let x = 0; x <= 40; x++) {
            let best = Infinity, on = false;
            for (const r of [ring, hole]) r.forEach(([ax, az], k) => {
                const [bx, bz] = r[(k + 1) % r.length]!, dx = bx - ax, dz = bz - az;
                if (az > z !== bz > z && x < ax + ((z - az) * dx) / dz) on = !on;
                const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
                best = Math.min(best, Math.hypot(x - ax - s * dx, z - az - s * dz));
            });
            const got = f.d[z * f.n + x]!;
            if (on) inside++;
            if (best < 4 || on) expect(got, `${x}, ${z}`).toBeCloseTo(on ? -best : best, 4);
            else expect(got).toBeGreaterThan(3.9);
        }
        expect(inside).toBeGreaterThan(300);
    });
});
