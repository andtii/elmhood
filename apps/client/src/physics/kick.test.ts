// Kicks: only when moving, along the motion and a little up, scaled by the prop's kick factor.
import { describe, expect, it } from 'vitest';
import { kickImpulse, KICK_MIN_SPEED } from './kick.ts';

const out = () => ({ x: 0, y: 0, z: 0 });

describe('kickImpulse', () => {
    it('is a push, not a kick, when walking slowly or for unkickable props', () => {
        expect(kickImpulse({ x: KICK_MIN_SPEED * 0.9, y: 0, z: 0 }, 0.43, 1, out())).toEqual({ x: 0, y: 0, z: 0 });
        expect(kickImpulse({ x: 7, y: 0, z: 0 }, 14, 0, out())).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('sends a ball ahead of a runner at about 1.5 times the running speed, slightly up', () => {
        const i = kickImpulse({ x: 0, y: 0, z: -7 }, 0.43, 1, out());
        expect(i.x).toBeCloseTo(0);
        expect(i.z / 0.43).toBeCloseTo(-10.5);
        expect(i.y).toBeGreaterThan(0);
        expect(i.y / 0.43).toBeLessThan(4.01);
    });

    it('caps the speed it gives (a falling or riding player does not launch things)', () => {
        const i = kickImpulse({ x: 40, y: -20, z: 0 }, 1, 1, out());
        expect(i.x).toBeCloseTo(13.5);
        expect(i.y).toBeCloseTo(4);
    });
});
