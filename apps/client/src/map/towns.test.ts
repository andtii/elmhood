import { describe, expect, it } from 'vitest';
import region from '../../../../town/region.json';
import { townsToGo } from './towns.ts';

const towns = region.towns as Parameters<typeof townsToGo>[0];

describe('towns on the map', () => {
    it('Älmhult and the built towns only, nearest first, each at its station', () => {
        const built = (k: string) => k === 'dio' || k === 'liatorp';
        expect(townsToGo(towns, built, 0, 0).map((t) => t.name)).toEqual(['Älmhult', 'Diö', 'Liatorp']);
        expect(townsToGo(towns, built, 7920, -12490).map((t) => t.name)).toEqual(['Älmhult', 'Liatorp', 'Diö']);
        expect(townsToGo(towns, built, 0, 0)[1]).toMatchObject({ name: 'Diö', x: 4760, z: -9160 });
        expect(townsToGo(towns, () => false, 0, 0).map((t) => t.name)).toEqual(['Älmhult']);
    });
});
