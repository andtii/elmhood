import { describe, expect, it } from 'vitest';
import { CAR_TYPES } from '../models.ts';
import { INSIDES } from '../inside/rooms.ts';
import { carModel } from './all.ts';
import { PANE } from './build.ts';
import { panesOf } from './glass.ts';

describe('the glass in a car one looks into', () => {
    it('is every pane that is left open there and nothing else, on the car\'s own vertices', () => {
        for (const type of CAR_TYPES) {
            if (!INSIDES[type]) continue;
            const { geo } = carModel(type), g = panesOf(geo), kind = geo.attributes.aKind!, data = geo.attributes.aData!;
            expect(g.attributes.position, type).toBe(geo.attributes.position);
            const n = g.index!.count / 3;
            expect(n, type).toBeGreaterThan(20); expect(n, type).toBeLessThan(400);
            const other = [...g.index!.array].filter((v) => kind.getX(v) !== PANE || data.getZ(v) <= 0);
            expect(other, type).toEqual([]);
        }
    });
});
