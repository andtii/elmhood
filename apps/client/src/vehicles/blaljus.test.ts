// Blåljushuset's colliders (tile -3_-5) take the emergency vehicles' sizes as plain numbers, so that
// loading the tile builds no models: they must be the models' own.
import { describe, expect, it } from 'vitest';
import { emergencyModels, FIRE_ENGINE, POLICE_CAR, TURNTABLE_LADDER } from '../../../../assets/vehicles/blaljus/index.ts';
import { PARKED, SIZE } from '../../../../town/tiles/-3_-5/buildings/w1408926450/parked.ts';

describe('the emergency vehicles at Blåljushuset', () => {
    it('collide with the sizes their models have', () => {
        const models = emergencyModels();
        for (const k of [FIRE_ENGINE, TURNTABLE_LADDER, POLICE_CAR]) {
            const m = models[k]!, s = SIZE[k]!;
            expect([s.len, s.width, s.height], `model ${k}`).toEqual([m.len, m.width, m.height].map((v) => Math.round(v * 100) / 100));
        }
        for (const p of PARKED) expect(SIZE[p.model], `parked ${p.model}`).toBeDefined();
    });
});
