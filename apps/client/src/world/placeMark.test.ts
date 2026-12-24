// The mark over a place to play: clear of the ground on any slope, its light on the ground.
import { describe, expect, it } from 'vitest';
import { BOB, RING, ROCK, markGeometry, ringHeight } from './placeMark.ts';

const grounds = { flat: () => 0, slope: (x: number, z: number) => 0.35 * x - 0.1 * z, kerb: (x: number) => (x > 0.6 ? 0.18 : 0), mound: (x: number, z: number) => 0.6 * Math.exp(-(x * x + z * z)) };

describe('a place\'s mark', () => {
    for (const [name, ground] of Object.entries(grounds)) it(`floats whole over the ground: ${name}`, () => {
        const g = markGeometry('#ffd45c', ground), p = g.getAttribute('position'), ride = g.getAttribute('ride'), c = g.getAttribute('color');
        let ring = 0, light = 0;
        for (let i = 0; i < p.count; i++) {
            const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], over = y - ground(x, z);
            if (ride.getX(i)) { ring++; if (!ride.getY(i)) expect(Math.hypot(x, z)).toBeGreaterThan(1); expect(over - BOB - ROCK).toBeGreaterThan(0.3); } else { light++; expect(over).toBeCloseTo(0.05, 4); if (Math.hypot(x, z) > 2.29) expect(c.getW(i)).toBe(0); }
        }
        expect(ring).toBeGreaterThan(300); expect(light).toBeGreaterThan(150);
        // (one mark, a few triangles: there are some twenty)
        expect(g.index!.count / 3).toBeLessThan(1400);
        expect(g.boundingSphere!.radius).toBeLessThan(6);
    });
    it('hangs no higher than it has to', () => { expect(ringHeight(grounds.flat)).toBe(RING.up); expect(ringHeight(grounds.slope)).toBeLessThan(RING.up + 0.7); });
});
