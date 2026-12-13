// A room's light, worked out once into its vertex colours (town-kit's lamplight.ts).
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { bakeLamps, lightOn, MeshBuilder, sheet, type RoomLamp } from '@elmhood/town-kit';

const lamp: RoomLamp = { at: [0, 2, 0], reach: 5, light: [1, 0.8, 0.5] };
const DIM = [0.1, 0.1, 0.1] as const;

describe('a room lit by its own lamps', () => {
    it('is brightest under a lamp, dimmer farther off and turned away, and no darker than the ambient light', () => {
        const under = lightOn([0, 0, 0], [0, 1, 0], [lamp], DIM)[0], off = lightOn([3, 0, 0], [0, 1, 0], [lamp], DIM)[0];
        const away = lightOn([0, 0, 0], [0, -1, 0], [lamp], DIM)[0], far = lightOn([9, 0, 0], [0, 1, 0], [lamp], DIM)[0];
        expect(under).toBeGreaterThan(off);
        expect(off).toBeGreaterThan(far);
        expect(under).toBeGreaterThan(away);
        expect(away).toBeGreaterThan(far);
        expect(far).toBe(0.1);
    });
    it('colours a floor by its light, never past white', () => {
        const m = new MeshBuilder();
        sheet(m, [-4, 0, -4], [8, 0, 0], [0, 0, 8], new Color(0.9, 0.9, 0.9), [0, 1, 0]);
        expect(m.triangles).toBe(128);
        const geo = bakeLamps(m.geometry(), [{ ...lamp, light: [9, 1, 1] }], DIM), pos = geo.getAttribute('position'), col = geo.getAttribute('color');
        let seen = 0;
        for (let i = 0; i < pos.count; i++) {
            const d = Math.hypot(pos.getX(i), pos.getZ(i));
            expect(col.getX(i)).toBeLessThanOrEqual(1);
            if (d < 0.1) { seen++; expect(col.getX(i)).toBe(1); expect(col.getZ(i)).toBeGreaterThan(0.3); }
            if (d > 5) expect(col.getZ(i)).toBeCloseTo(0.09);
        }
        expect(seen).toBeGreaterThan(0);
    });
});
