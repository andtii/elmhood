import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cores, mb, ms, percent, rate } from './amounts.ts';

test('amounts', () => {
    assert.deepEqual([mb(27_824_128), mb(268_435_456), ms(66.8), ms(1.25), percent(0.2), percent(0.005), rate(1_594_000), rate(900)], ['27 MB', '256 MB', '67 ms', '1,3 ms', '20 %', '0,5 %', '1,5 MB/s', '0,9 kB/s']);
    assert.deepEqual([cores(0.0625), cores(2), cores(0.3)], ['1/16 kärna', '2 kärnor', '30 % av en kärna']);
});
