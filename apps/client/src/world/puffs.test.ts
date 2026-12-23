import { afterEach, describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
import { addLamps, lampAt, removeLamps, updateLamps } from '../sky/lamps.ts';
import { light } from '../sky/materials.ts';
import { Puffs, puffLit } from './puffs.ts';

afterEach(() => { removeLamps('t'); light.night = 0; updateLamps(0, 0, 0); });

describe('a puff of breath', () => {
    it('is as dense as ever by day, and hardly there in the dark but under a lamp', () => {
        expect(puffLit(0, 0)).toEqual({ dense: 1, warm: 0 });
        expect(puffLit(1, 0).dense).toBeLessThan(0.3);
        expect(puffLit(1, 0.4)).toEqual({ dense: 1, warm: 1 });
        // no jump as the evening comes
        for (let n = 0; n < 1; n += 0.05) expect(Math.abs(puffLit(n + 0.05, 0.1).dense - puffLit(n, 0.1).dense)).toBeLessThan(0.05);
    });
    it('takes the light of the lamp it is under', () => {
        light.night = 1;
        addLamps('t', [{ x: 10, y: 155, z: 0, r: 15, k: 1 }]);
        updateLamps(0, 0, 1);
        expect(lampAt(10, 0)).toBeGreaterThan(0.8);
        expect(lampAt(-60, 0)).toBe(0);
        expect(lampAt(5000, 0)).toBe(0);
        const p = new Puffs('t', 4), c = p.points.geometry.getAttribute('color') as BufferAttribute;
        p.put(10, 151, 0, 0.4, 0.8); p.put(-60, 151, 0, 0.4, 0.8);
        expect(c.getW(0)).toBeCloseTo(0.8); expect(c.getX(0)).toBeGreaterThan(c.getZ(0));
        expect(c.getW(1)).toBeCloseTo(0.2); expect(c.getX(1)).toBe(1);
        p.dispose();
    });
});
