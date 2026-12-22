import { describe, expect, it } from 'vitest';
import { BK_SPOT_COUNT, bkIdealPower, bkZone } from '@elmhood/protocol';
import { meter, releaseHint } from './release.ts';

describe('the shot at Haganäs', () => {
    it('coaches both axes at every spot', () => {
        for (let spot = 0; spot < BK_SPOT_COUNT; spot++) {
            const power = bkIdealPower(spot), band = bkZone(spot);
            expect(releaseHint({ spot, aim: 0, power })).toBe('Bra släpp');
            expect(releaseHint({ spot, aim: .1, power })).toBe('Mer åt vänster');
            expect(releaseHint({ spot, aim: -.1, power })).toBe('Mer åt höger');
            expect(releaseHint({ spot, aim: 0, power: power + band * 1.1 })).toBe('Mindre kraft');
            expect(releaseHint({ spot, aim: 0, power: power - band * 1.1 })).toBe('Mer kraft');
        }
    });
    it('allows a second pass without skipping the peak', () => {
        expect([0, 450, 900, 1350, 1800, 2250].map(meter)).toEqual([0, .5, 1, .5, 0, .5]);
    });
});
