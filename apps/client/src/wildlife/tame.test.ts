import { beforeEach, expect, it } from 'vitest';
import { ASIDE, ASK, EAT_S, GONE, WAIT_S, endOffer, offer, offerTick, pickFor, startOffer, step, stopAt, turned } from './tame.ts';

beforeEach(() => { endOffer(); offer.near = ''; offer.nearD = Infinity; });

it('comes up, stops at arm\'s length and never walks into anybody', () => {
    for (const [k, young] of [[1, false], [0.55, true]] as const) {
        let x = 10, z = 3, there = false, t = 0;
        while (!there && t < WAIT_S) { ({ x, z, there } = step(x, z, 0, 0, k, young, 1 / 60)); t += 1 / 60; }
        expect(there).toBe(true);
        expect(Math.hypot(x, z)).toBeCloseTo(stopAt(k), 0);
        expect(Math.hypot(x, z)).toBeGreaterThan(stopAt(k) - 0.01);
        // the player walks up to it: it stays
        expect(step(1, 0, 0, 0, k, young, 1 / 60)).toEqual({ x: 1, z: 0, there: true });
    }
});

it('the nearest free one comes to somebody else', () => {
    const tame = [['a', { x: 3, z: 0 }], ['b', { x: 6, z: 0 }], ['far', { x: 90, z: 0 }]] as const;
    expect(pickFor(0, 0, tame, new Set())).toBe('a');
    expect(pickFor(0, 0, tame, new Set(['a']))).toBe('b');
    expect(pickFor(0, 0, tame, new Set(['a', 'b']))).toBe('');
});

it('one turns to the one that comes', () => {
    offer.x = 5; offer.z = 0;     // east
    let yaw = 1;
    for (let i = 0; i < 180; i++) yaw = turned(yaw, 0, 0, 1 / 60);
    expect(yaw).toBeCloseTo(-Math.PI / 2 + ASIDE, 2);
});

it('is offered only to one that is near, and is over when it has eaten or one walks off', () => {
    expect(startOffer()).toBe(false);
    offer.near = 'a/0'; offer.nearD = ASK + 1;
    expect(startOffer()).toBe(false);
    offer.nearD = 5;
    expect(startOffer()).toBe(true);
    expect(startOffer()).toBe(false);
    expect(offerTick(false, 5, 1)).toBe('');
    expect(offerTick(true, 2, 1)).toBe('eats');
    expect(offerTick(true, 2, EAT_S - 1)).toBe('');
    expect(offer.on).toBe(true);
    offerTick(true, 2, 1.1);
    expect(offer.on).toBe(false);
    offer.near = 'a/0'; offer.nearD = 5; startOffer();
    offerTick(false, GONE + 1, 0.1);
    expect(offer.on).toBe(false);
});
