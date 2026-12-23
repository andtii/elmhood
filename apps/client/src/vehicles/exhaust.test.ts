import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { Exhaust, thrownUp } from './exhaust.ts';

describe('what the wheels throw up', () => {
    it('is water where it is wet, snow where the road is white, and nothing where it is dry or slow', () => {
        expect(thrownUp(16, 0, 0)).toEqual({ water: 0, snow: 0 });
        expect(thrownUp(4, 1, 1)).toEqual({ water: 0, snow: 0 });
        expect(thrownUp(16, 1, 0)).toEqual({ water: 1, snow: 0 });
        expect(thrownUp(16, 1, 0.3)).toEqual({ water: 1, snow: 0 });   // (a thin snow: the streets are bare)
        expect(thrownUp(16, 0.5, 1)).toEqual({ water: 0, snow: 1 });
        expect(thrownUp(9, 1, 0).water).toBeLessThan(thrownUp(12, 1, 0).water);
    });
    it('comes from the rear wheels, stays behind on the road and is gone again', () => {
        const e = new Exhaust(), at: number[][] = [], yaw = 0.7, m = new Matrix4().makeRotationY(yaw).setPosition(100, 50, -30), eye = { x: 0, y: 0, z: 0 };
        e.put = (x, y, z, big, dense) => { at.push([x - 100, y - 50, z + 30, big, dense]); };
        e.wheels(m, 1.4, 0.75, 14, 12345, 7, thrownUp(14, 1, 0), 1, eye);
        expect(at.length).toBeGreaterThan(8);
        for (const [x, y, z, big, dense] of at as [number, number, number, number, number][]) {
            const back = x * Math.sin(yaw) + z * Math.cos(yaw), out = x * Math.cos(yaw) - z * Math.sin(yaw);
            expect(back).toBeGreaterThan(1.5); expect(back).toBeLessThan(11);
            expect(Math.abs(out)).toBeLessThan(1.4);
            expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(1.2);
            expect(big).toBeLessThan(3.2); expect(dense).toBeLessThan(0.6);
        }
        at.length = 0;
        e.wheels(m, 1.4, 0.75, 14, 12345, 7, thrownUp(14, 0, 0), 1, eye);
        expect(at).toEqual([]);
    });
});
