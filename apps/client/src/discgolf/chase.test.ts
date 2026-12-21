import { describe, expect, it } from 'vitest';
import { DiscChase } from './chase.ts';
import type { Phase } from './flight.ts';

const shot = () => ({ x: 1, y: 2, z: 3, vx: 0, vz: -20, phase: 'air' as Phase });
const dt = 1 / 60;

describe('disc chase', () => {
    it('trails the disc above ground, eases through a turn and holds its heading on impact', () => {
        const c = new DiscChase(), d = shot();
        for (let i = 0; i < 60; i++) {
            d.z += d.vz * dt;
            expect(c.update(d, dt, false, false)).toBe(true);
        }
        expect(c.target.z).toBe(d.z);
        expect(c.offset.z).toBeGreaterThan(3);
        expect(c.offset.y).toBeGreaterThan(0);
        d.vx = 10;
        c.update(d, dt, false, false);
        expect(c.yaw).toBeLessThan(0);
        expect(c.yaw).toBeGreaterThan(-0.1);
        const heading = c.yaw;
        d.phase = 'drop'; d.vz = 8;
        c.update(d, dt, false, false);
        expect(c.yaw).toBe(heading);
    });

    it('follows a long roll and holds the last spot after the card arrives, then returns', () => {
        const c = new DiscChase(), d = shot();
        d.phase = 'roll';
        for (let i = 0; i < 180; i++) {
            d.z -= 0.05;
            expect(c.update(d, dt, false, false)).toBe(true);
        }
        d.phase = 'rest'; d.z -= 0.01;
        expect(c.update(null, 0.5, false, false)).toBe(true);
        expect(c.target.z).toBe(d.z);
        expect(c.update(null, 1, false, false)).toBe(false);
    });

    it('releases the view on walking, aiming or a cancelled flight', () => {
        const c = new DiscChase(), d = shot();
        c.update(d, dt, false, false);
        expect(c.update(null, dt, false, false)).toBe(false);
        c.update(d, dt, false, false);
        d.phase = 'basket';
        expect(c.update(null, dt, false, false)).toBe(true);
        expect(c.inBasket).toBe(true);
        expect(c.update(null, dt, false, true)).toBe(false);
        c.update(shot(), dt, false, false);
        expect(c.update(null, dt, true, false)).toBe(false);
    });
});
