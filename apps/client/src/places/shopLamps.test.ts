import { afterEach, describe, expect, it } from 'vitest';
import { lampsRound } from '../sky/lamps.ts';
import { ShopLamps, shopLamps } from './shopLamps.ts';

const door = { nx: 0, nz: 1 }, at = { x: 0, y: 150, z: 0 };
const all = new ShopLamps();
afterEach(() => all.clear());

describe("an open shop's light", () => {
    it('falls outside its front, along all of it', () => {
        const l = shopLamps(at, door, 3.2);
        expect(l.length).toBe(2);
        for (const q of l) { expect(q.z).toBeGreaterThan(0.3); expect(Math.abs(q.x)).toBeLessThan(3.2); }
        expect(l[0]!.x + l[1]!.x).toBeCloseTo(0);
        expect(shopLamps(at, door, 0.8).length).toBe(1);
    });
    it('is there while it is open, and the map is told only of news', () => {
        all.set('a', shopLamps(at, door, 2));
        expect(all.tell(0, 0)).toBe(true);
        expect(lampsRound(0, 2)).toBeGreaterThan(0.5);
        all.set('a', shopLamps(at, door, 2));
        expect(all.tell(5, 0)).toBe(false);
        all.set('a', []);
        expect(all.tell(0, 0)).toBe(true);
        expect(lampsRound(0, 2)).toBe(0);
        // one that is closed as one comes is no news
        all.set('b', []);
        expect(all.tell(0, 0)).toBe(false);
    });
    it('is let go far off, with the next news', () => {
        all.set('a', shopLamps(at, door, 2)); all.tell(0, 0);
        all.set('b', shopLamps({ x: 500, y: 150, z: 0 }, door, 2)); all.tell(500, 0);
        expect(lampsRound(0, 2)).toBe(0);
        expect(lampsRound(500, 2)).toBeGreaterThan(0.5);
    });
});
