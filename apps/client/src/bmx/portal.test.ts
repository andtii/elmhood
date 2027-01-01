import { expect, it } from 'vitest';
import { BACK, FRONT, PORTAL, atPortal, inPortal } from './portal.ts';

it('is offered before the door, and one comes out where walking on leads away from it', () => {
    expect(atPortal(FRONT.x, FRONT.z)).toBe(true); expect(inPortal(FRONT.x, FRONT.z)).toBe(false); expect(inPortal(PORTAL.x, PORTAL.z)).toBe(true);
    const on = { x: BACK.x - Math.sin(BACK.yaw) * 3, z: BACK.z - Math.cos(BACK.yaw) * 3 }; expect(Math.hypot(on.x - PORTAL.x, on.z - PORTAL.z)).toBeGreaterThan(7.9);
    const at = { x: FRONT.x - Math.sin(FRONT.yaw) * 5, z: FRONT.z - Math.cos(FRONT.yaw) * 5 }; expect(inPortal(at.x, at.z)).toBe(true);
});
