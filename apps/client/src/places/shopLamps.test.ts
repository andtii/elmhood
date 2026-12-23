import { afterEach, describe, expect, it } from 'vitest';
import { handPanes, LocalFrame, MeshBuilder, Wall } from '@elmhood/town-kit';
import { lampsRound } from '../sky/lamps.ts';
import { ShopLamps, glassBy, shopLamps } from './shopLamps.ts';

const door = { nx: 0, nz: 1 }, at = { x: 0, y: 150, z: 0 };
const all = new ShopLamps();
afterEach(() => all.clear());

describe("an open shop's light", () => {
    it('falls outside its front, along all of it', () => {
        const l = shopLamps(at, door, -3.2, 3.2);
        expect(l.length).toBe(2);
        for (const q of l) { expect(q.z).toBeGreaterThan(0.3); expect(Math.abs(q.x)).toBeLessThan(3.2); }
        expect(l[0]!.x + l[1]!.x).toBeCloseTo(0);
        expect(shopLamps(at, door, -0.8, 0.8).length).toBe(1);
    });
    it('is there while it is open, and the map is told only of news', () => {
        all.set('a', shopLamps(at, door, -2, 2));
        expect(all.tell(0, 0)).toBe(true);
        expect(lampsRound(0, 2)).toBeGreaterThan(0.5);
        all.set('a', shopLamps(at, door, -2, 2));
        expect(all.tell(5, 0)).toBe(false);
        all.set('a', []);
        expect(all.tell(0, 0)).toBe(true);
        expect(lampsRound(0, 2)).toBe(0);
        // one that is closed as one comes is no news
        all.set('b', []);
        expect(all.tell(0, 0)).toBe(false);
    });
    it('is let go far off, with the next news', () => {
        all.set('a', shopLamps(at, door, -2, 2)); all.tell(0, 0);
        all.set('b', shopLamps({ x: 500, y: 150, z: 0 }, door, -2, 2)); all.tell(500, 0);
        expect(lampsRound(0, 2)).toBe(0);
        expect(lampsRound(500, 2)).toBeGreaterThan(0.5);
    });
    it("goes along a hand-made shop's own windows: those Wall.pane drew at the street in the door's wall", () => {
        handPanes.clear();
        const w = new Wall(new MeshBuilder(), new LocalFrame(0, 0, 0, 150), -10, 0, 1, 0, 0, 1, 20), n = { nx: w.n[0], nz: w.n[2] };
        const [x, y, z] = w.at(10, 0);
        w.pane(11, 13.5, 0.4, 2.4, -0.05);
        w.pane(9.2, 9.6, 0.4, 2.4, -0.05);        // too narrow
        w.pane(6, 9, 3.4, 5, -0.05);              // upstairs
        w.pane(7, 9, 0.5, 2, -0.05, 0.5, true);   // a home's
        expect(handPanes.size).toBe(1);
        const [lo, hi] = glassBy({ x, y, z }, n, handPanes.values(), 4);
        expect(Math.max(-lo, hi)).toBeCloseTo(3.5); expect(Math.min(-lo, hi)).toBeCloseTo(0);
        // the lamps stand on the same side as the glass
        const [px, , pz] = w.at(12, 0), l = shopLamps({ x, y, z }, n, lo, hi);
        expect(l.some((q) => Math.hypot(q.x - px, q.z - pz) < 2)).toBe(true);
        expect(glassBy({ x, y, z }, { nx: -n.nx, nz: -n.nz }, handPanes.values(), 4)).toEqual([-2, 2]);
        handPanes.clear();
    });
});
