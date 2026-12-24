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

describe('Field.fillSpecks', () => {
    it('fills a speck of ground shut in by surfaces, and leaves a garden', () => {
        const f = field();
        f.stampPolygon(rect(2.5, 2.5, 38.5, 38.5), [rect(9.6, 9.6, 11.4, 10.4), rect(20, 20, 30, 30)], 5);
        expect(f.at(10, 10)).toBeGreaterThan(0);
        f.fillSpecks();
        expect(f.at(10, 10)).toBeLessThan(0);
        expect(f.at(25, 25)).toBeGreaterThan(0);
        expect(f.at(20.5, 25)).toBeGreaterThan(0);
        expect(f.at(1, 20)).toBeGreaterThan(0);
    });
});

describe('Field.closeSeams', () => {
    // a street's pavement and the paving before the houses, which begins where that one ends: on a row of samples
    const seam = () => {
        const f = field();
        f.stampPolygon(rect(2, 6.5, 38, 9.98), undefined, 0);
        f.stampPolygon(rect(2, 10.02, 38, 20), undefined, 5);
        return f;
    };
    it('leaves no hole where two shapes meet, and moves no edge of theirs', () => {
        const f = seam(), was = f.d.slice();
        const holes = () => { let k = 0; for (let z = 8; z < 19; z++) for (let x = 5; x < 35; x++) if (f.at(x, z) > -0.1) k++; return k; };
        expect(holes()).toBeGreaterThan(0);
        f.closeSeams();
        expect(holes()).toBe(0);
        const other = seam();
        other.d.set(was);
        for (const z of [5, 6, 7, 20, 21]) for (let x = 5; x < 35; x++) expect(f.at(x, z)).toBeCloseTo(other.at(x, z), 5);
    });
    it('leaves a strip of ground between two of them', () => {
        const f = field();
        f.stampPolygon(rect(2, 2, 10.4, 30), undefined, 5);
        f.stampPolygon(rect(11.6, 2, 20, 30), undefined, 6);
        const was = f.at(11, 15);
        expect(was).toBeGreaterThan(0);
        f.closeSeams();
        expect(f.at(11, 15)).toBe(was);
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

describe('Field.stampPolygon on an outline', () => {
    it('has the samples that lie on it, to the last bit, on the side they are', () => {
        // a sample a rounding error inside counts as ground, and closing gaps makes a metre of it
        let on = 0;
        for (let k = 0; k < 400; k++) {
            const c: [number, number] = [20, 20], u = (k % 23 + 3) / 10, v = (k % 17 + 2) / 10, a = k % 5 + 2, b = k % 3 + 3;
            const ring: [number, number][] = [[c[0] - u * a, c[1] - v * a], [c[0] + u * b, c[1] + v * b], [c[0] + 12, c[1] - 14 + v]];
            const f = field();
            f.stampPolygon(ring, undefined, 1);
            let best = Infinity, inside = false;
            ring.forEach(([ax, az], i) => {
                const [bx, bz] = ring[(i + 1) % 3]!, dx = bx - ax, dz = bz - az;
                if (az > 20 !== bz > 20 && 20 < ax + ((20 - az) * dx) / dz) inside = !inside;
                const s = Math.max(0, Math.min(1, ((20 - ax) * dx + (20 - az) * dz) / (dx * dx + dz * dz)));
                best = Math.min(best, Math.hypot(20 - ax - s * dx, 20 - az - s * dz));
            });
            if (best < 1e-12) on++;
            expect(f.d[20 * f.n + 20]! < 0, `${k}`).toBe(inside && best > 0);
        }
        expect(on).toBeGreaterThan(100);
    });
});

describe('Field.cutPolygon', () => {
    it('takes a traffic island out of the asphalt, which is its own all round it and nowhere else', () => {
        const f = field();
        f.stampPolygon(rect(2, 2, 38, 30), undefined, 0);
        f.cutPolygon(rect(12, 10, 20, 18), 7);
        expect(f.at(16, 14)).toBeCloseTo(4);
        expect(f.at(12, 14)).toBeCloseTo(0);
        expect(f.at(9, 14)).toBeCloseTo(-3);
        expect(f.ownerAt(11, 14)).toBe(7);
        expect(f.ownerAt(8, 14)).toBe(0);
        // where there is no asphalt, none appears
        f.cutPolygon(rect(32, 26, 39, 36), 8);
        expect(f.at(36, 33)).toBeGreaterThan(0);
        expect(f.ownerAt(36, 33)).not.toBe(8);
        // and it can be told whose the island itself is
        f.ownPolygon(rect(12, 10, 20, 18), 9);
        expect([f.ownerAt(16, 14), f.ownerAt(24, 14)]).toEqual([9, 0]);
    });
});

describe('how deep inside the asphalt a place is', () => {
    const lot = (x0: number, x1: number): [number, number][] => [[x0, 10], [x1, 10], [x1, 40], [x0, 40]];
    it('goes by the edge of all of it: none where two car parks lie side by side', () => {
        const f = new Field(0, 0, 60, () => true, 0);
        f.stampPolygon(lot(10, 25.2), undefined, 0); f.stampPolygon(lot(24.8, 40), undefined, 1);
        expect(f.at(25, 25)).toBeGreaterThan(-0.3);   // (as each by itself has it)
        const outline = [9, 10, 11].map((x) => f.at(x, 25));
        f.deepen(() => true);
        expect(f.at(25, 25)).toBeLessThan(-14); expect(f.at(25, 25)).toBeGreaterThan(-16);
        expect(f.at(20, 13)).toBeCloseTo(-3, 1); expect(f.at(13, 25)).toBeCloseTo(-3, 1);
        expect([9, 10, 11].map((x) => f.at(x, 25))).toEqual(outline);
    });
    it('is what it was in one shape by itself, and at the tile\'s border', () => {
        const f = new Field(0, 0, 60, () => true, 0), g = new Field(0, 0, 60, () => true, 0);
        for (const q of [f, g]) q.stampPolygon([[-5, 20], [65, 20], [65, 34], [-5, 34]], undefined, 0);
        f.deepen(() => true);
        for (let x = 0; x <= 60; x += 5) for (let z = 21; z < 34; z += 1) expect(f.at(x, z), `${x}, ${z}`).toBeCloseTo(g.at(x, z), 1);
    });
});
