import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { RED_LAMP, Streaks, mirrored, streakOf } from './streaks.ts';

const UP = { x: 0, y: 1, z: 0 };
describe('a lamp in a wet road', () => {
    it('has its streak on the road, from its foot towards the eye, round where a mirror would show it', () => {
        const m = new Matrix4(), lamp = { x: 3, y: 100.8, z: 5 }, eye = { x: 3, y: 101.6, z: 17 };
        expect(streakOf(lamp, 0.8, UP, eye, m)).toBe(true);
        const a = new Vector3(0, 0, 0).applyMatrix4(m), b = new Vector3(0, 0, 1).applyMatrix4(m), mirror = 5 + 12 * 0.8 / 2.4;
        for (const p of [a, b]) { expect(p.x).toBeCloseTo(3); expect(p.y).toBeCloseTo(100.05); }
        expect(a.z).toBeGreaterThan(5); expect(a.z).toBeLessThan(mirror); expect(b.z).toBeGreaterThan(mirror); expect(b.z).toBeLessThan(17);
    });
    it('has none for an eye on the road or far away', () => {
        const m = new Matrix4(), lamp = { x: 0, y: 0.8, z: 0 };
        expect(streakOf(lamp, 0.8, UP, { x: 0, y: 0.1, z: 10 }, m)).toBe(false);
        expect(streakOf(lamp, 0.8, UP, { x: 0, y: 1.6, z: 300 }, m)).toBe(false);
    });
    it('is there at night on a wet, bare road only, at the end of the car one sees', () => {
        const s = new Streaks(), m = new Matrix4(), n = () => { s.flush(); return s.mesh.count; };
        const tail = (z: number) => mirrored(s, m, 0.6, 0.8, 2.2, { x: 0, y: 1.6, z }, RED_LAMP);
        s.now(1, 1, 0); tail(12); expect(n()).toBe(2);
        tail(-12); expect(n()).toBe(0);
        for (const [night, wet, snow] of [[0, 1, 0], [1, 0.2, 0], [1, 1, 1]] as const) { s.now(night, wet, snow); tail(12); expect(n()).toBe(0); }
    });
});
