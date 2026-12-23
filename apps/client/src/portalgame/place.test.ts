import { expect, test } from 'vitest';
import { placeOf } from './place.ts';

test('a portal is walked into from before it and from behind, not past it, whichever way it faces', () => {
    for (const yaw of [0, 1, Math.PI, -Math.PI / 2]) {
        const p = placeOf({ x: 100, z: -50, yaw, half: 1.3 }), a = p.before(3), b = p.before(-3);
        expect(p.local(a.x, a.z).ahead).toBeCloseTo(3); expect(p.local(a.x, a.z).side).toBeCloseTo(0);
        expect(p.at(a.x, a.z)).toBe(true); expect(p.at(b.x, b.z)).toBe(false); expect(p.inside(a.x, a.z)).toBe(false);
        // half a step to either side of its middle is in it, two metres isn't
        const side = (m: number) => p.inside(100 + Math.cos(yaw) * m, -50 - Math.sin(yaw) * m);
        expect(side(0.5)).toBe(true); expect(side(-0.5)).toBe(true); expect(side(2)).toBe(false); expect(side(-2)).toBe(false);
    }
});
