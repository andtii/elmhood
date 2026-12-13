import { describe, expect, it } from 'vitest';
import { fogReach } from './light.ts';

describe('fog reach', () => {
    it('opens the haze to the view on a clear day and keeps it in fog, rain and snow', () => {
        expect(fogReach({ fog: 0, rain: 0, snowfall: 0 }, 4000)).toBeCloseTo(4000 / 900, 5);
        expect(fogReach({ fog: 1, rain: 0, snowfall: 0 }, 4000)).toBe(1);
        expect(fogReach({ fog: 0, rain: 0, snowfall: 1 }, 2000)).toBeCloseTo(Math.sqrt(2000 / 900), 5);
        expect(fogReach({ fog: 0, rain: 0, snowfall: 0 }, 600)).toBe(1);
    });
});
