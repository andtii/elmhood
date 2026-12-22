import { assert, test } from 'vitest';
import { SHUF_HW, SHUF_START, shufPowerFor, shufPuck, shufThrow } from '@elmhood/protocol';
import { guideLength, targetBand, verdict } from './shot.ts';

test('the guide stops at the lip or the nearer side', () => {
    assert.equal(guideLength(4, .1, 0, 1), 4 - SHUF_START);
    for (const sign of [-1, 1]) {
        assert.closeTo(guideLength(4, sign * .1, sign * .2, .98), (SHUF_HW - .1) / .2, .0001);
    }
});

test('gold spans the high zones and a little more drops off', () => {
    for (const len of [2.4, 4, 6.6]) {
        const [low, high] = targetBand(len);
        const fire = (power: number) => verdict(shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power }));
        assert.match(fire(low + .003), /Zon 2/);
        assert.match(fire(shufPowerFor(len, .08)), /Zon 3/);
        assert.match(fire(shufPowerFor(len, .01)), /Hänger/);
        assert.match(fire(high + .015), /Över kanten/);
        assert.match(fire(.05), /kort/);
    }
});

test('knocking an opponent off counts even if the striker stops short', () => {
    const run = shufThrow([shufPuck(1, 0, 1.94)], 4, 0, { x: 0, dx: 0, dy: 1, power: 1 });
    assert.match(verdict(run), /Utknuffad/);
});
