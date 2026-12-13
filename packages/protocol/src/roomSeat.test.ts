import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomSeat } from './roomSeat.ts';

test('a room seat: room/<hall>/<n>, plain characters, not too long; anything else none', () => {
    assert.equal(roomSeat('room/lokstallarna/34'), 'room/lokstallarna/34');
    assert.equal(roomSeat('room/blackbird-1/0'), 'room/blackbird-1/0');
    assert.equal(roomSeat(undefined), '');
    assert.equal(roomSeat(''), '');
    assert.equal(roomSeat('train/0/7/T1'), '');            // a train's is the train's own
    assert.equal(roomSeat('room/ö/1'), '');
    assert.equal(roomSeat('room/a b/1'), '');
    assert.equal(roomSeat('room/' + 'x'.repeat(80)), '');
});
