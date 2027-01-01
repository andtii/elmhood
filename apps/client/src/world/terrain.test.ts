// Floors raised over the ground (a rink's pad, a skatepark's slab, a jetty): who stands under one that came after them.
import { afterEach, describe, expect, it } from 'vitest';
import { addFloor, floorOver, raised, removeFloor } from './terrain.ts';

afterEach(() => { removeFloor('a'); removeFloor('b'); });
const pad = (y: number) => (x: number) => (Math.abs(x) < 10 ? y : null);

describe('a floor that comes after the player', () => {
    it('is told of, and is over whoever stands in the ground under it', () => {
        const was = raised.version;
        addFloor('a', pad(141));
        expect(raised.version).toBe(was + 1);
        expect(floorOver(0, 140.2, 0)).toBe(141);
    });
    it('leaves those on it, beside it or well below it where they are', () => {
        addFloor('a', pad(141));
        expect(floorOver(0, 141, 0)).toBeNull();
        expect(floorOver(0, 141.5, 0)).toBeNull();
        expect(floorOver(12, 140, 0)).toBeNull();
        expect(floorOver(0, 130, 0)).toBeNull();
    });
    it('of two, the upper one; a floor that is gone is over nobody', () => {
        addFloor('a', pad(141)); addFloor('b', pad(141.4));
        expect(floorOver(0, 140, 0)).toBe(141.4);
        removeFloor('b');
        expect(floorOver(0, 140, 0)).toBe(141);
        removeFloor('a');
        expect(floorOver(0, 140, 0)).toBeNull();
    });
});
