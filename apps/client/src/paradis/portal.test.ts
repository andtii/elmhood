import { describe, expect, it } from 'vitest';
import { LANDFORMS } from '@elmhood/protocol';
import { MTB_TRAILS } from '../mtb/trails.ts';
import { BACK, FRONT, PORTAL, atPortal, inPortal, portalLocal } from './portal.ts';
import { LIFTS, onLine } from './lift.ts';

describe('the portal to Paradisfjället', () => {
    it('stands near the top, clear of the trails and the lift', () => {
        const hill = LANDFORMS.find((f) => f.sled)!;
        const d = Math.hypot(PORTAL.x - hill.x, PORTAL.z - hill.z);
        expect(d).toBeGreaterThan(15);
        expect(d).toBeLessThan(40);
        for (const t of MTB_TRAILS) for (const [x, z] of t.pts) expect(Math.hypot(x - PORTAL.x, z - PORTAL.z)).toBeGreaterThan(12);
        const l = LIFTS[0]!;
        for (let s = -10; s < l.len + 10; s += 2) { const p = onLine(l, s, 0); expect(Math.hypot(p.x - PORTAL.x, p.z - PORTAL.z)).toBeGreaterThan(12); }
    });
    it('faces the top, offers itself before it, takes one through its ring, and puts one back before it', () => {
        const hill = LANDFORMS.find((f) => f.sled)!;
        expect(portalLocal(hill.x, hill.z).ahead).toBeGreaterThan(20);
        expect(atPortal(PORTAL.x + 3, PORTAL.z)).toBe(true);
        expect(atPortal(PORTAL.x - 3, PORTAL.z)).toBe(false);
        expect(inPortal(PORTAL.x, PORTAL.z + 0.5)).toBe(true);
        expect(inPortal(PORTAL.x + 2, PORTAL.z)).toBe(false);
        expect(inPortal(BACK.x, BACK.z)).toBe(false);
        expect(atPortal(BACK.x, BACK.z)).toBe(false);
        expect(atPortal(FRONT.x, FRONT.z)).toBe(true);
        // the camera follows some 6 m behind one: before the portal's light, not in it
        expect(portalLocal(BACK.x + 6 * Math.sin(BACK.yaw), BACK.z + 6 * Math.cos(BACK.yaw)).ahead).toBeGreaterThan(1.5);
        // walking on from there takes one away from it, not in again
        expect(portalLocal(BACK.x - Math.sin(BACK.yaw), BACK.z - Math.cos(BACK.yaw)).ahead).toBeGreaterThan(portalLocal(BACK.x, BACK.z).ahead + 0.9);
    });
});
