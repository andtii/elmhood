import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntityState } from '@elmhood/protocol';
import type { Rider } from '../trains/inside/others.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { VOICE } from '../config.ts';

// where the other rider's place in the train is now (trains/inside/others.ts), or null: not in a train we know
let place: { x: number; y: number; z: number } | null = null;
vi.mock('../trains/inside/others.ts', () => ({ inTrain: (_s: unknown, _t: number, out: Rider) => { if (place) Object.assign(out, place); return !!place; } }));
const { apart } = await import('./apart.ts');

const me = (anim: string, v = 0) => ({ anim, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, z: v } });
const other = (anim: string, z: number, v = 0) => ({ kind: 'player', samples: [{ t: 0, e: { kind: 'player', x: 0, y: 0, z, yaw: 0, vx: 0, vy: 0, vz: v, anim } as EntityState }] });

describe('how far away another player is for the voice', () => {
    beforeEach(() => { place = null; });
    it('is as they last said on foot', () => {
        expect(apart(me('idle'), other('walk', 12), 0)).toBe(12);
        expect(apart(me('idle'), { kind: 'player', samples: [] }, 0)).toBeNaN();
    });
    it("is none for a load test's player, however near", () => {
        expect(apart(me('idle'), { ...other('idle', 2), test: true }, 0)).toBeNaN();
        expect(apart(me('idle'), { ...other('idle', 2), test: false }, 0)).toBe(2);
    });
    it("is their place in the train for a rider, however old their last word: the call isn't hung up on", () => {
        const late = other(RIDE_ANIM, 110, 55);         // two seconds behind at 55 m/s
        expect(apart(me(RIDE_ANIM, 55), late, 2000)).toBeGreaterThan(VOICE.dropRadius);
        place = { x: 1, y: 0, z: 0 };
        expect(apart(me(RIDE_ANIM, 55), late, 2000)).toBe(1);
    });
    it('is none between a rider and somebody on foot while the train runs', () => {
        place = { x: 1, y: 0, z: 0 };
        expect(apart(me('idle'), other(RIDE_ANIM, 5, 55), 0)).toBeNaN();
        expect(apart(me('idle'), other(RIDE_ANIM, 5), 0)).toBe(1);
    });
});
