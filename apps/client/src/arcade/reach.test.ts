import { describe, expect, it } from 'vitest';
import { machineInReach, standOf } from './reach.ts';
import type { Machine } from './types.ts';

const m = (id: string, x: number, z: number, fx: number, fz: number): Machine => ({ id, kind: 'upright', game: 'algen', x, y: 10, z, fx, fz, trim: '#fff' });
const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

describe('machineInReach', () => {
    const a = m('a', 0, 0, 0, 1), b = m('b', 2, 0, 0, 1);
    it('finds the machine the player stands in front of, facing it', () => {
        const [x, z] = standOf(a);
        expect(machineInReach([a, b], x, 10, z, yawTo(x, z, 0, 0))?.id).toBe('a');
    });
    it('not with the back to it, not from behind, not from another floor', () => {
        const [x, z] = standOf(a);
        expect(machineInReach([a], x, 10, z, yawTo(x, z, 0, 0) + Math.PI)).toBeNull();
        expect(machineInReach([a], 0, 10, -1, yawTo(0, -1, 0, 0))).toBeNull();
        expect(machineInReach([a], x, 13, z, yawTo(x, z, 0, 0))).toBeNull();
    });
    it('the nearer of two', () => {
        const [x, z] = standOf(b);
        expect(machineInReach([a, b], x - 0.3, 10, z, yawTo(x - 0.3, z, 2, 0))?.id).toBe('b');
    });
});
