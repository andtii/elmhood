import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { okAboard, trainSeat, type Aboard } from './aboard.ts';

const a = (s?: number, c = 0, t = 'T1'): Aboard => ({ t, c, x: 1, y: 1.1, z: 0.7, yaw: 0, ...(s === undefined ? {} : { s }) });

describe('what the server passes on', () => {
    it('is possible numbers only', () => {
        assert.equal(okAboard(a()), true); assert.equal(okAboard(a(63)), true);
        const bad: Partial<Aboard>[] = [{ t: '' }, { t: 'x'.repeat(65) }, { t: 'a b' }, { t: '<b>' }, { t: 'å' }, { t: 'a\u0000' }, { c: -1 }, { c: 1.5 }, { c: 99 }, { c: NaN }, { x: 21 }, { x: NaN }, { y: -1 }, { y: Infinity }, { z: 2.5 }, { yaw: NaN }, { s: -1 }, { s: 0.5 }, { s: 500 }, { s: NaN }];
        for (const b of bad) assert.equal(okAboard({ ...a(1), ...b }), false, JSON.stringify(b));
    });
    it('is a seat only for those who sit, and never one of a room', () => {
        assert.equal(trainSeat(null), ''); assert.equal(trainSeat(a()), '');
        assert.equal(trainSeat(a(4, 1)), 'train/1/4/T1');
        // (a train's id is the client's word: it can't make one seat look like another)
        assert.notEqual(trainSeat(a(1, 1, '1/T')), trainSeat(a(1, 1, 'T')));
    });
});
