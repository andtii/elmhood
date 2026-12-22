import { describe, expect, it } from 'vitest';
import { ARM, NEAR, aimText, crop, fileName, heldOut, placeName, towards } from './frame.ts';

const at = { x: 10, y: 140, z: -20 };

describe('a selfie', () => {
    it('is a 4:3 picture in the middle of the screen, upright on an upright one', () => {
        expect(crop(1600, 900)).toEqual({ x: 200, y: 0, w: 1200, h: 900 });
        expect(crop(1024, 768)).toEqual({ x: 0, y: 0, w: 1024, h: 768 });
        const p = crop(390, 844);
        expect(p.w).toBe(390); expect(p.h).toBeCloseTo(520); expect(p.y).toBeCloseTo(162);
    });

    it('is seen from before the face, looking back at it, whichever way one faces', () => {
        for (const yaw of [0, 1, 2.5, -2]) {
            const c = heldOut(at, yaw, 0, Infinity, 1600, 900), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
            expect((c.x - at.x) * fx + (c.z - at.z) * fz).toBeCloseTo(ARM);
            // the camera's own ahead is the other way
            expect(-Math.sin(c.yaw) * fx - Math.cos(c.yaw) * fz).toBeCloseTo(-1);
            expect(c.y! - at.y).toBeGreaterThan(1);
            expect(c.y! - at.y).toBeLessThan(2.4);
        }
    });

    it('is nearer when a wall is there, and never in the face', () => {
        expect(heldOut(at, 0, 0, 1.25, 1600, 900).z).toBeCloseTo(at.z - 1);
        expect(heldOut(at, 0, 0, 0.2, 1600, 900).z).toBeCloseTo(at.z - NEAR);
    });

    it('sees wider where the picture does not fill the screen from top to bottom', () => {
        expect(heldOut(at, 0, 0, 9, 1600, 900).fov).toBeCloseTo(58);
        const upright = heldOut(at, 0, 0, 9, 390, 844).fov;
        expect(upright).toBeGreaterThan(90);
        expect(upright).toBeLessThan(110);
    });

    it('turns the friends to the phone', () => {
        // yaw 0 looks to -z
        expect(towards(0, 0, { x: 0, z: -3 })).toBeCloseTo(0);
        expect(towards(0, 0, { x: -3, z: 0 })).toBeCloseTo(Math.PI / 2);
    });

    it('says who is in it, where, and when', () => {
        expect(aimText(1, 1)).toBe('1 kompis är med på bilden');
        expect(aimText(3, 4)).toBe('3 kompisar är med på bilden');
        expect(aimText(0, 2)).toMatch(/Vänd dig/);
        expect(aimText(0, 0)).toMatch(/Be dina kompisar/);
        expect(placeName('Storgatan')).toBe('Storgatan');
        expect(placeName('')).toBe('Älmhults kommun');
        expect(fileName(Date.UTC(2026, 11, 22, 13, 5))).toBe('elmhood-selfie-2026-12-22-1405.jpg');
    });
});
