import { test } from 'node:test';
import assert from 'node:assert/strict';
import { silentMp3, silentSeconds } from './silentMp3.ts';

test('a silent mp3 is MPEG-1 Layer III frames back to back, exactly 32 kbps, at least as long as asked', () => {
    const b = silentMp3(227.92);
    let frames = 0, at = 0;
    while (at < b.length) {
        assert.deepEqual([b[at], b[at + 1], b[at + 3]], [0xff, 0xfb, 0xc0], `header at ${at}`);
        at += b[at + 2] === 0x12 ? 105 : (assert.equal(b[at + 2], 0x10), 104);
        frames++;
    }
    assert.equal(at, b.length);
    const played = (frames * 1152) / 44100;
    assert.ok(played >= 227.92 && played < 227.92 + 0.03, `${played}`);
    // what a browser reckons from the size at 32 kbps agrees with what plays
    assert.ok(Math.abs(silentSeconds(b) - played) < 0.01, `${silentSeconds(b)} vs ${played}`);
});
