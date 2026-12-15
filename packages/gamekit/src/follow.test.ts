// A page at the made-up game (tug.ts) over a network with delay and jitter: its own player moves at
// once and ends where the server has it, the others move evenly and as little behind as they can.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEHIND_MAX, BEHIND_MIN, Follower, readFrame, type View } from './follow.ts';
import { Table } from './table.ts';
import { TUG } from './tug.ts';
import { NO_PAD, type Pad } from './types.ts';

type F = { x: number; y: number[] };
const VIEW: View<F> = {
    read: (n) => ({ x: n[0]!, y: n.slice(1) }),
    mix: (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y.map((v, i) => v + (b.y[i]! - v) * k) }),
    on: (f) => ({ x: f.x, y: [...f.y] }),
    led: (_f, seat) => [seat],
    take: (to, from, i) => { to.y[i] = from.y[i]!; },
    at: (f, i) => ({ x: 0, y: f.y[i]! }),
    move: (f, i, _dx, dy) => { f.y[i]! += dy; },
};

/** Plays `ms` with `delay` + 0..`jitter` ms each way, in order; `pad(t)`: what we (seat 0) hold. */
function play(ms: number, delay: number, jitter: number, pad: (t: number) => Pad, lose: (t: number) => boolean = () => false) {
    let r = 7;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const t = new Table(TUG, [], 1), f = new Follower<F>(TUG, VIEW, []);
    t.sit(0, 1, true); t.sit(1, 2, true); t.sit(2, 3, true); t.sit(3, 4, true);
    t.pad(1, 1, 0, 1, 0);                        // seat 1 walks on evenly
    const up: { at: number; go: () => void }[] = [], down: { at: number; go: () => void }[] = [];
    const post = (q: typeof up, now: number, go: () => void) => q.push({ at: Math.max(q.at(-1)?.at ?? 0, now + delay + rnd() * jitter), go });
    let held = '', steps = 0;
    const own: number[] = [], other: number[] = [];
    for (let now = 0; now < ms; now += 1) {
        for (const q of [up, down]) while (q.length && q[0]!.at <= now) q.shift()!.go();
        while ((steps + 1) * 1000 / 60 <= now) { t.step(); if (++steps % 2 === 0) { const text = t.frame(); if (!lose(now)) post(down, now, () => f.take(readFrame(text)!, nowOf())); } }
        if (now % 16 === 0) {
            const p = pad(now), k = JSON.stringify(p);
            if (k !== held) { held = k; const n = f.press(p, now); post(up, now, () => t.pad(0, n, p.mx, p.my, p.b)); }
            const s = f.shown(0, now);
            own.push(s ? s.y[0]! : NaN); other.push(s ? s.y[1]! : NaN);
        }
        clock = now;
    }
    return { t, f, own, other };
}
let clock = 0;
const nowOf = () => clock;
const walk = (from: number, to: number) => (t: number): Pad => (t >= from && t < to ? { mx: 0, my: 1, b: 0 } : NO_PAD);

for (const [delay, jitter] of [[10, 5], [35, 20], [75, 20]] as const) test(`${delay} ms each way and ${jitter} ms of jitter`, () => {
    const { t, f, own, other } = play(4000, delay, jitter, walk(2000, 3000));
    const i = Math.ceil(2000 / 16);
    assert.ok(own[i + 2]! > 0.1, `our own moves within two frames: ${own[i + 2]}`);
    for (let k = i; k < own.length; k++) assert.ok(Math.abs(own[k]! - own[k - 1]!) < 0.14, `even: ${own[k]! - own[k - 1]!}`);
    assert.ok(Math.abs(own.at(-1)! - t.play.pack()[1]!) < 0.02, 'and ends where the server has it');
    // the other one: 5 m/s is 0.08 m a picture, never still and never a leap
    for (let k = 60; k < other.length; k++) assert.ok(other[k]! - other[k - 1]! > 0.03 && other[k]! - other[k - 1]! < 0.13, `${k}: ${other[k]! - other[k - 1]!}`);
    assert.ok(f.behind >= BEHIND_MIN && f.behind <= 35 + jitter + 5, `behind ${f.behind}`);
});

test('a network that jitters more is followed further behind, and not without end', () => {
    const { f } = play(6000, 40, 300, () => NO_PAD);
    assert.ok(f.behind > 90 && f.behind <= BEHIND_MAX, `${f.behind}`);
});

test('a pause of the frames, and a match that stood still, are got over', () => {
    const { t, own } = play(6000, 30, 10, walk(3000, 3500), (now) => now > 1000 && now < 2000);
    assert.ok(Math.abs(own.at(-1)! - t.play.pack()[1]!) < 0.02);
    const f = new Follower<F>(TUG, VIEW, []), tb = new Table(TUG, [], 1);
    tb.sit(0, 1, true); tb.sit(1, 2, true);
    for (let i = 0; i < 5; i++) f.take(readFrame(tb.frame())!, i * 500);
    tb.pad(1, 1, 0, 1, 0);
    for (let i = 0; i < 60; i++) { tb.step(); tb.step(); f.take(readFrame(tb.frame())!, 2500 + i * 33.4); f.shown(0, 2500 + i * 33.4); }
    const s = f.shown(0, 2500 + 59 * 33.4)!;
    assert.ok(tb.play.pack()[2]! - s.y[1]! < 0.6, 'no more than the buffer behind');
});

test('what is no frame is null', () => {
    for (const s of ['', 'x', '1,2', '1,4,0,0', '1,1,0,0,5,1', '1,1,0,0,1,1,9', '1,99,0,0,0']) assert.equal(readFrame(s), null, s);
});
