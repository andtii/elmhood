import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SEAT_KEPT, SeatTable, okAboard, type Aboard } from './aboard.ts';

const a = (s?: number, c = 0, t = 'T1'): Aboard => ({ t, c, x: 1, y: 1.1, z: 0.7, yaw: 0, ...(s === undefined ? {} : { s }) });

describe('who sits where', () => {
    it('gives a seat to the first one, and keeps it theirs while they say so', () => {
        const t = new SeatTable();
        assert.equal(t.says('ann', a(4)), true);
        assert.equal(t.says('bo', a(4)), false);
        assert.equal(t.says('ann', a(4)), true);
        assert.equal(t.owner('T1', 0, 4), 'ann');
        assert.equal(t.says('bo', a(5)), true);
        assert.equal(t.count(), 2);
    });
    it('is one seat each: another one frees the first', () => {
        const t = new SeatTable();
        t.says('ann', a(4)); t.says('ann', a(9));
        assert.equal(t.owner('T1', 0, 4), ''); assert.equal(t.owner('T1', 0, 9), 'ann');
        assert.equal(t.count(), 1);
    });
    it('frees a seat when its owner is refused another', () => {
        const t = new SeatTable();
        t.says('ann', a(4)); t.says('bo', a(5));
        assert.equal(t.says('bo', a(4)), false);
        assert.equal(t.count(), 1); assert.equal(t.owner('T1', 0, 5), '');
    });
    it('frees a seat when they stand up, get off, change car or train, or leave', () => {
        const t = new SeatTable();
        for (const then of [() => t.says('ann', a()), () => t.says('ann', null), () => t.free('ann')]) {
            t.says('ann', a(4)); then();
            assert.equal(t.count(), 0); assert.equal(t.says('bo', a(4)), true);
            t.says('bo', null);
        }
        t.says('ann', a(4)); t.says('ann', a(4, 1)); assert.equal(t.owner('T1', 0, 4), ''); assert.equal(t.owner('T1', 1, 4), 'ann');
        t.says('ann', a(4, 1, 'T2')); assert.equal(t.owner('T1', 1, 4), ''); assert.equal(t.owner('T2', 1, 4), 'ann');
    });
    it('keeps the seat of a lost connection for half a minute', () => {
        const t = new SeatTable();
        t.says('ann', a(4)); t.lost('ann', 1000); t.tick(1000 + SEAT_KEPT);
        assert.equal(t.says('bo', a(4)), false);
        assert.equal(t.says('ann', a(4)), true);          // back in time
        t.tick(1e9); assert.equal(t.owner('T1', 0, 4), 'ann');
        t.lost('ann', 2e9); t.tick(2e9 + SEAT_KEPT + 1);
        assert.equal(t.owner('T1', 0, 4), ''); assert.equal(t.says('bo', a(4)), true);
        t.lost('nobody', 0); t.tick(1e12); assert.equal(t.count(), 1);
    });
    it('is another seat with the same number in another car or train', () => {
        const t = new SeatTable();
        assert.deepEqual([t.says('a', a(1, 0)), t.says('b', a(1, 1)), t.says('c', a(1, 0, 'T2')), t.says('d', a(0, 11)), t.says('e', a(1, 10))], [true, true, true, true, true]);
    });
});

describe('what the server passes on', () => {
    it('is possible numbers only', () => {
        assert.equal(okAboard(a()), true); assert.equal(okAboard(a(63)), true);
        const bad: Partial<Aboard>[] = [{ t: '' }, { t: 'x'.repeat(65) }, { c: -1 }, { c: 1.5 }, { c: 99 }, { c: NaN }, { x: 21 }, { x: NaN }, { y: -1 }, { y: Infinity }, { z: 2.5 }, { yaw: NaN }, { s: -1 }, { s: 0.5 }, { s: 500 }, { s: NaN }];
        for (const b of bad) assert.equal(okAboard({ ...a(1), ...b }), false, JSON.stringify(b));
    });
});
