import { describe, expect, it } from 'vitest';
import { fogReach, veilOf } from './light.ts';

describe('fog reach', () => {
    it('opens the haze to the view on a clear day and keeps it in fog, rain and snow', () => {
        expect(fogReach({ fog: 0, rain: 0, snowfall: 0 }, 4000)).toBeCloseTo(4000 / 900, 5);
        expect(fogReach({ fog: 1, rain: 0, snowfall: 0 }, 4000)).toBe(1);
        expect(fogReach({ fog: 0, rain: 0, snowfall: 1 }, 2000)).toBeCloseTo(Math.sqrt(2000 / 900), 5);
        expect(fogReach({ fog: 0, rain: 0, snowfall: 0 }, 600)).toBe(1);
    });
});

describe('what fog and rain take of the view', () => {
    const left = (d: number, fog: number, rain: number) => { const v = veilOf(fog, rain, 2000); return Math.exp(-d * v.per) * v.share + 1 - v.share; };
    it('is nothing on a dry day and next to nothing in a drizzle', () => {
        expect(veilOf(0, 0, 4000)).toEqual({ share: 0, per: 0 });
        expect(left(300, 0, 0.12)).toBeGreaterThan(0.97);
    });
    it('in rain takes the far hills, not the street one stands in, and more the harder it falls', () => {
        expect(left(40, 0, 0.7)).toBeGreaterThan(0.9);
        expect(left(300, 0, 0.7)).toBeLessThan(0.75);
        expect(left(1500, 0, 0.7)).toBeLessThan(0.12);
        for (let r = 0.05; r < 1; r += 0.05) expect(left(500, 0, r + 0.05)).toBeLessThanOrEqual(left(500, 0, r));
    });
});
