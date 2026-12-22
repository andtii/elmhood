import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Badminton, CLEAR, DROP, LONG, PLAYING, POINTS, SERVICE, SHORT, SMASH, TAPE, WIDE } from './badminton.ts';
import { NO_PAD } from '../../gamekit/src/types.ts';

test('diagonal service, steep finish, soft drop and fast smash', () => {
    const m = new Badminton(1);
    for (const kind of [SERVICE, CLEAR, SMASH, DROP]) {
        m.x = -5; m.y = 1; m.h = kind === SERVICE ? 1 : 2.8;
        m.strike(0, kind, -1, []);
        assert.ok(m.tx <= LONG && Math.abs(m.ty) < WIDE);
        assert.ok(m.ty < 0);
        if (kind === DROP) assert.ok(m.tx < SHORT);
        else assert.ok(m.tx > SHORT);
        if (kind === SMASH) assert.ok(m.duration < .7);
        m.flight(.15 * m.duration);
        const first = m.x - m.ox;
        m.flight(m.duration * .85);
        assert.ok(first > (m.tx - m.x) * 2);
        for (let k = 0; k <= 200; k++) {
            m.flight(m.duration * k / 200);
            if (Math.abs(m.x) < .045) assert.ok(m.h >= TAPE);
        }
        assert.ok(Math.abs(m.x - m.tx) < .001);
        assert.equal(m.h, 0);
    }
});

test('same rally through a restart, absent player and local prediction', () => {
    const a = new Badminton(43), b = new Badminton(9);
    for (let i = 0; i < 114; i++) a.step([NO_PAD, null], 1/60);
    assert.equal(a.phase, PLAYING);
    assert.ok(!b.unpack([]));
    assert.ok(b.unpack(a.pack()));
    b.lead(0, { mx: 1, my: 1, b: 0 }, .08);
    assert.ok(b.p[0].x > a.p[0].x);
    assert.equal(b.x, a.x);
    assert.deepEqual(b.p[1], a.p[1]);
    b.unpack(a.pack());
    for (let i = 0; i < 7200; i++) {
        const pads = [i < 300 ? null : NO_PAD, null];
        a.step(pads, 1/60); b.step(pads, 1/60);
    }
    assert.deepEqual(a.pack(), b.pack());
    assert.ok(a.over());
});

test('chasing the ring teaches recovery, standing still loses, and the bot can finish', () => {
    for (const delay of [-1, .25, .7, 99]) {
        let won = 0;
        for (let seed = 1; seed <= 20; seed++) {
            const m = new Badminton(seed);
            for (let j = 0; j < 18000 && !m.over(); j++) {
                const q = m.p[0], incoming = m.time > delay && m.last === 1;
                const dx = (incoming ? m.tx : -3.5) - q.x, dy = (incoming ? m.ty : 0) - q.y;
                const length = Math.max(.15, Math.hypot(dx, dy));
                const pad = delay === 99 ? NO_PAD : { mx: dx/length, my: dy/length, b: 0 };
                m.step([delay < 0 ? null : pad, null], 1/60);
            }
            assert.ok(m.over());
            if (m.scores[0] === POINTS) won++;
        }
        if (delay === 99) assert.equal(won, 0);
        else assert.ok(won >= (delay === .25 ? 12 : 2));
    }
});
