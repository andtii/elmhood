import { describe, expect, it } from 'vitest';
import { RIFF, riffSeconds, ironSound } from './ironSound.ts';

describe('the hero emote sound', () => {
    it('is a short riff of power chords in order', () => {
        expect(riffSeconds()).toBeGreaterThan(1);
        expect(riffSeconds()).toBeLessThan(3);
        for (let i = 1; i < RIFF.length; i++) expect(RIFF[i][1]).toBeGreaterThanOrEqual(RIFF[i - 1][1] + RIFF[i - 1][2] - 1e-9);
    });
    it('stays silent far away and without audio', () => {
        expect(() => ironSound(100)).not.toThrow();
        expect(() => ironSound(1)).not.toThrow();
    });
});
