import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SEAT_KEPT, SEAT_MAX, SeatTable, plainName } from './seats.ts';
import { trainSeat, type Aboard } from './aboard.ts';

const a = (s?: number, c = 0, t = 'T1'): Aboard => ({ t, c, x: 1, y: 1.1, z: 0.7, yaw: 0, ...(s === undefined ? {} : { s }) });

describe('who sits where', () => {
    it('gives a seat to the first one, and keeps it theirs while they say so', () => {
        const t = new SeatTable();
        assert.equal(t.says('ann', trainSeat(a(4))), true);
        assert.equal(t.says('bo', trainSeat(a(4))), false);
        assert.equal(t.says('ann', trainSeat(a(4))), true);
        assert.equal(t.owner(trainSeat(a(4, 0, 'T1'))), 'ann');
        assert.equal(t.says('bo', trainSeat(a(5))), true);
        assert.equal(t.count(), 2);
    });
    it('is one seat each: another one frees the first', () => {
        const t = new SeatTable();
        t.says('ann', trainSeat(a(4))); t.says('ann', trainSeat(a(9)));
        assert.equal(t.owner(trainSeat(a(4, 0, 'T1'))), ''); assert.equal(t.owner(trainSeat(a(9, 0, 'T1'))), 'ann');
        assert.equal(t.count(), 1);
    });
    it('frees a seat when its owner is refused another', () => {
        const t = new SeatTable();
        t.says('ann', trainSeat(a(4))); t.says('bo', trainSeat(a(5)));
        assert.equal(t.says('bo', trainSeat(a(4))), false);
        assert.equal(t.count(), 1); assert.equal(t.owner(trainSeat(a(5, 0, 'T1'))), '');
    });
    it('frees a seat when they stand up, get off, change car or train, or leave', () => {
        const t = new SeatTable();
        for (const then of [() => t.says('ann', trainSeat(a())), () => t.says('ann', ''), () => t.free('ann')]) {
            t.says('ann', trainSeat(a(4))); then();
            assert.equal(t.count(), 0); assert.equal(t.says('bo', trainSeat(a(4))), true);
            t.says('bo', '');
        }
        t.says('ann', trainSeat(a(4))); t.says('ann', trainSeat(a(4, 1))); assert.equal(t.owner(trainSeat(a(4, 0, 'T1'))), ''); assert.equal(t.owner(trainSeat(a(4, 1, 'T1'))), 'ann');
        t.says('ann', trainSeat(a(4, 1, 'T2'))); assert.equal(t.owner(trainSeat(a(4, 1, 'T1'))), ''); assert.equal(t.owner(trainSeat(a(4, 1, 'T2'))), 'ann');
    });
    it('keeps the seat of a lost connection for half a minute', () => {
        const t = new SeatTable();
        t.says('ann', trainSeat(a(4))); t.lost('ann', 1000); t.tick(1000 + SEAT_KEPT);
        assert.equal(t.says('bo', trainSeat(a(4))), false);
        assert.equal(t.says('ann', trainSeat(a(4))), true);          // back in time
        t.tick(1e9); assert.equal(t.owner(trainSeat(a(4, 0, 'T1'))), 'ann');
        t.lost('ann', 2e9); t.tick(2e9 + SEAT_KEPT + 1);
        assert.equal(t.owner(trainSeat(a(4, 0, 'T1'))), ''); assert.equal(t.says('bo', trainSeat(a(4))), true);
        t.lost('nobody', 0); t.tick(1e12); assert.equal(t.count(), 1);
    });
    it('is another seat with the same number in another car or train', () => {
        const t = new SeatTable();
        assert.deepEqual([t.says('a', trainSeat(a(1, 0))), t.says('b', trainSeat(a(1, 1))), t.says('c', trainSeat(a(1, 0, 'T2'))), t.says('d', trainSeat(a(0, 11))), t.says('e', trainSeat(a(1, 10)))], [true, true, true, true, true]);
    });
});

describe('a seat\'s name', () => {
    it('is plain characters, not too many', () => {
        for (const ok of ['train/0/7/1084:2026-12-13', 'room/waiting_hall/12', '5:gps', 'x'.repeat(SEAT_MAX)]) assert.equal(plainName(ok, SEAT_MAX), true, ok);
        for (const bad of ['', 'x'.repeat(SEAT_MAX + 1), 'a b', 'a,b', 'a;b', 'a\nb', '\u0000', 'ö', '<i>', '😀']) assert.equal(plainName(bad, SEAT_MAX), false, bad);
    });
});
