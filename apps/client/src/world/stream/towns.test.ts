import { describe, expect, it } from 'vitest';
import region from '../../../../../town/region.json';
import { areaKey, boxDistance, nearTown, LEAVE, REACH, type TownBox } from './towns.ts';

const towns = region.towns as TownBox[];
const has = (k: string) => k === 'dio' || k === 'liatorp';

describe('which town the player is at', () => {
    it('keys are the pipeline\'s folders', () => {
        expect(areaKey('Diö')).toBe('dio');
        expect(areaKey('Älmhult')).toBe('almhult');
        expect(areaKey('Lönsboda')).toBe('lonsboda');
    });
    it('a player anywhere in Älmhult gets Älmhult\'s graph and never a town\'s', () => {
        for (const [x, z] of [[0, 0], [74, -60], [-1625, 1375], [1125, -1625], [2000, -3250], [-2000, 2500]] as const)
            expect(nearTown(towns, has, x, z, '')).toBe('');
        // Älmhult's whole box is farther than REACH from every other town's
        const alm = towns.find((t) => t.name === 'Älmhult')!;
        for (const t of towns) if (t !== alm) {
            const corners = [[alm.minX, alm.minZ], [alm.minX, alm.maxZ], [alm.maxX, alm.minZ], [alm.maxX, alm.maxZ]] as const;
            const d = Math.min(...corners.map(([x, z]) => boxDistance(t, x, z)));
            expect(d, t.name).toBeGreaterThan(REACH);
        }
    });
    it('Diö\'s from 2 km out, kept to 2.5 km, and back to Älmhult\'s beyond', () => {
        const dio = towns.find((t) => t.name === 'Diö')!;
        expect(nearTown(towns, has, 4760, -9160, '')).toBe('dio');
        const x = dio.minX - REACH + 10;
        expect(nearTown(towns, has, x, -9500, '')).toBe('dio');
        expect(nearTown(towns, has, dio.minX - REACH - 10, -9500, '')).toBe('');
        expect(nearTown(towns, has, dio.minX - LEAVE + 10, -9500, 'dio')).toBe('dio');
        expect(nearTown(towns, has, dio.minX - LEAVE - 10, -9500, 'dio')).toBe('');
    });
    it('a town without roads is never chosen', () => {
        expect(nearTown(towns, (k) => k === 'dio', 7920, -12490, '')).toBe('');
        expect(nearTown(towns, has, 7920, -12490, '')).toBe('liatorp');
    });
});

describe('between two towns', () => {
    it('the town one stands in wins over the one one came from', () => {
        expect(nearTown(towns, has, 7920, -12490, 'dio')).toBe('liatorp');
        expect(nearTown(towns, has, 4760, -9160, 'liatorp')).toBe('dio');
    });
    it('half way it keeps the one it has', () => {
        const dio = towns.find((t) => t.name === 'Diö')!, lia = towns.find((t) => t.name === 'Liatorp')!;
        const x = (dio.maxX + lia.minX) / 2, z = (dio.minZ + lia.maxZ) / 2;
        const a = nearTown(towns, has, x, z, 'dio'), b = nearTown(towns, has, x, z, 'liatorp');
        expect(a).toBe('dio');
        expect(b).toBe('liatorp');
    });
});
