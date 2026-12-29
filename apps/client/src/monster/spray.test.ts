import { describe, expect, it } from 'vitest';
import { Bits } from './spray.ts';

const bit = (more = {}) => ({ x: 0, y: 1, z: 0, vx: 2, vy: 3, vz: 0, lasts: 2, big: 0.1, floor: 0, ...more });
describe('what the wheels throw up', () => {
    it('flies, falls, lies on the ground and is gone', () => {
        const b = new Bits(10, 1, 0.1);
        b.throw(bit());
        let top = 0;
        for (let i = 0; i < 90; i++) { b.step(1 / 60); top = Math.max(top, b.list[0]!.y); }
        expect(top).toBeGreaterThan(1.3); expect(b.list[0]!.y).toBe(0); expect(b.list[0]!.x).toBeGreaterThan(1);
        for (let i = 0; i < 40; i++) b.step(1 / 60);
        expect(b.list.length).toBe(0);
    });
    it('there are never more than there is room for, and dust goes with the wind', () => {
        const b = new Bits(5, -0.02, 2);
        for (let i = 0; i < 20; i++) b.throw(bit({ vx: 0, vy: 0, x: 0 }));
        expect(b.list.length).toBe(5);
        for (let i = 0; i < 60; i++) b.step(1 / 60, 3, 0);
        expect(b.list[0]!.x).toBeGreaterThan(1); expect(b.list[0]!.y).toBeGreaterThan(0.9);
    });
});
