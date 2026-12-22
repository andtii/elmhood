import { expect, it } from 'vitest';
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { toWorld, type CabinFrame } from './cabin.ts';
import { Rider } from './rider.ts';

const body = () => {
    const at = { x: 0, y: 0, z: 0 };
    const put = (x: number, y: number, z: number) => { at.x = x; at.y = y; at.z = z; };
    return { at, b: { place: put, moveTo: (x: number, y: number, z: number) => put(x, y - FOOT, z), reset() { /* */ } } as unknown as PlayerBody };
};

it('gets in, sits, turns with the vehicle, stands up and leaves, and the seat is free again', () => {
    const f: CabinFrame = { x: 10, y: 5, z: -3, yaw: 3.1, slope: 0 }, v = { f, taken: new Set([4]) };
    const { at, b } = body(), r = new Rider(), turn = { set: NaN, add: 0 };
    const place = (x: number, y: number, z: number) => toWorld(f, x, y, z, { x: 0, y: 0, z: 0 });
    r.enter(b, 'a', f, { x: 0, y: 1, z: 2 });
    expect(at).toEqual(place(0, 1, 2));
    expect([r.key, r.seat]).toEqual(['a', -1]);
    r.sit(v, 2, turn);
    expect(turn.set).toBe(3.1);
    expect([...v.taken]).toEqual([4, 2]);
    f.x = 14; f.yaw = -3.1;                      // on, and past the half turn: the short way round
    r.hold(b, v, { x: 1, y: 1, z: 0 }, 1 / 60, turn);
    expect(turn.add).toBeCloseTo(2 * Math.PI - 6.2, 6);
    expect(at.x).toBeCloseTo(place(1, 1, 0).x, 6);
    expect(at.y).toBeCloseTo(6.02, 6);
    r.stand(b, v, { x: 0, y: 1, z: 0 });
    expect([r.key, r.seat, v.taken.has(2)]).toEqual(['a', -1, false]);
    r.sit(v, 2, turn);
    r.leave(b, v, { x: 2, y: 0, z: 0 }, () => 4.8);
    expect([r.key, r.seat, v.taken.has(2), at.y]).toEqual(['', -1, false, 4.8]);
    r.leave(b, v, { x: 2, y: 0, z: 0 }, () => null);
    expect(at.y).toBe(5);                        // no ground known there: as high as it stands
});
