// The light a train throws round it (glow.ts): along each car's side, under none of its neighbours.
import { describe, expect, it } from 'vitest';
import { carModel } from './cars/all.ts';
import { CARS, type CarType } from './models.ts';
import { tileData } from '../world/tileIndex.ts';
import { PIECE } from '../sky/headlights.ts';
import { hasWindows, lampOf, onPlatformAt, pieces, platformsIn } from './glow.ts';

describe('the light from a train\'s windows', () => {
    it('lies along the car, within its ends, evenly on both sides of its middle', () => {
        for (const t of ['x31First', 'x31Mid', 'x11', 'x55Mid', 'sjSeats'] as const) {
            const { box } = carModel(t), at = pieces(box), mid = (box.x0 + box.x1) / 2;
            expect(at.length, t).toBeGreaterThan(1);
            expect(at[0]! - PIECE / 2, t).toBeGreaterThan(box.x0); expect(at[at.length - 1]! + PIECE / 2, t).toBeLessThan(box.x1);
            expect(at[0]! + at[at.length - 1]!, t).toBeCloseTo(2 * mid, 5);
        }
    });
    it('the glare sits before each cab\'s lower lamps', () => {
        for (const t of Object.keys(CARS) as CarType[]) {
            const m = carModel(t);
            if (!m.cab) continue;
            const [x, y, z] = lampOf(t, m);
            expect(x, t).toBeGreaterThan(m.box.x1 - 2); expect(y, t).toBeGreaterThan(1.1); expect(y, t).toBeLessThan(2.6); expect(z, t).toBeGreaterThan(0.4); expect(z, t).toBeLessThan(1.5);
        }
    });
    it('lies on a platform where there is one, looked for once a tile', () => {
        let read = 0;
        const areas = [{ kind: 'grass', ring: [[0, -9], [90, -9], [90, -1], [0, -1]] }, { kind: 'platform', ring: [[10, -8], [20, -8], [20, -4], [10, -4]] }].map((a) => ({ ...a, get kind() { read++; return a.kind; } }));
        tileData.set('+0_+0', { areas } as never);
        expect([onPlatformAt(15, -6), onPlatformAt(15, -2), onPlatformAt(30, -6), onPlatformAt(300, -6)]).toEqual([true, false, false, false]);
        expect(read).toBe(areas.length);
        expect(platformsIn(areas as never)).toHaveLength(1);
        tileData.delete('+0_+0');
    });
    it('comes from no engine and no goods wagon', () => { expect([hasWindows('timber'), hasWindows('rc6'), hasWindows('x11')]).toEqual([false, false, true]); });
});
