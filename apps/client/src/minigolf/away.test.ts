import { expect, it } from 'vitest';
import { FAR, letGo } from './away.ts';

const out = { inside: false, round: false, playing: false };
it('a course goes when the player is far off and done with it', () => {
    expect(letGo(FAR + 1, out)).toBe(true);
    expect(letGo(FAR - 1, out)).toBe(false);
    expect(letGo(FAR + 1, { ...out, inside: true })).toBe(false);
    expect(letGo(FAR + 1, { ...out, round: true })).toBe(false);
});
it('far off when the round goes: the screen closes before the course goes', () => {
    expect(letGo(FAR + 1000, { ...out, playing: true })).toBe(false);
});
