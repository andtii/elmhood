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
