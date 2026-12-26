import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from './basketball.ts';
import { matchSeats, boardMax } from '../../protocol/src/games.ts';
import type { Pad } from '../../gamekit/src/types.ts';

const DT = 1 / 60, NOBODY: (Pad | null)[] = [null, null, null, null, null, null];
const pad = (mx: number, my: number, b = 0): (Pad | null)[] => [{ mx, my, b }, null, null, null, null, null];

/** A match in play with the ball in the hands of seat 0's player at (x, y), everybody else at the other end. */
function alone(x: number, y: number) {
    const m = new K.Basketball(28, 15, 7);
    m.phase = K.PLAYING;
    m.p.forEach((q, i) => { q.x = -12; q.y = i * 2 - 5; q.think = 99; q.tx = -12; q.ty = q.y; });
    m.on[0] = true;
    m.ctl[0] = 0;
    Object.assign(m.p[0]!, { x, y, face: 0 });
    m.ball.owner = 0; m.ball.last = 0;
    return m;
}
/** Holds the shot for `s` seconds and follows it down; what happened. */
function shoot(m: K.Basketball, s: number) {
    const ks: number[] = [];
    for (let t = 0; t < 240 && !ks.some((k) => k === K.TWO || k === K.THREE || k === K.BOUNCE); t++)
        for (const e of m.step(pad(0, 0, t * DT < s ? 1 : 0), DT)) ks.push(e.k);
    return ks;
}

test('a shot let go in the green goes in from everywhere, for two or three', () => {
    for (const [x, y, points] of [[8, 0, 2], [9, 4, 2], [12.4, -4, 2], [5.2, 0, 3], [7, 5.5, 3], [12.4, 6.9, 3], [11.4, 1, 2]] as const) {
        const m = alone(x, y), ks = shoot(m, K.GREEN * .85);
        assert.ok(ks.includes(K.PERFECT), `${x},${y}: ${ks}`);
        assert.equal(m.scores[0], points, `${x},${y}: ${ks}`);
    }
});

test('let go far too early the shot falls short, and somebody may take the ball', () => {
    const m = alone(5.5, 0), ks = shoot(m, .15);
    assert.ok(!ks.includes(K.PERFECT));
    assert.equal(m.scores[0], 0);
});

test('running at the hoop, the shot is a dunk', () => {
    const m = alone(9, 1), ks: number[] = [];
    for (let t = 0; t < 120; t++) for (const e of m.step(pad(1, -.15, m.p[0]!.x > 10 ? 1 : 0), DT)) ks.push(e.k);
    assert.ok(ks.includes(K.LEAP) && ks.includes(K.SLAM), `${ks}`);
    assert.equal(m.scores[0], 2);
    assert.equal(m.only === 1 || m.ball.owner >= 3, true);
});

test('a pass reaches a team mate, and the one who passed alone steers them', () => {
    const m = alone(0, 0);
    Object.assign(m.p[1]!, { x: 5, y: 3, tx: 5, ty: 3 });
    m.step(pad(1, .6, 2), DT);
    assert.equal(m.ctl[0], 1);
    for (let t = 0; t < 60 && m.ball.owner < 0; t++) m.step(pad(0, 0), DT);
    assert.equal(m.ball.owner, 1);
});

test('a defender who jumps in front swats the shot away', () => {
    const m = alone(6, 0);
    Object.assign(m.p[3]!, { x: 6.75, y: 0, tx: 6.75, ty: 0 });
    let blocked = false;
    for (let t = 0; t < 90; t++) {
        if (t === 26) { m.p[3]!.vh = 3.5; m.p[3]!.h = .01; }
        for (const e of m.step(pad(0, 0, t < 36 ? 1 : 0), DT)) blocked ||= e.k === K.BLOCK;
    }
    assert.ok(blocked);
    assert.equal(m.scores[0], 0);
});

test('a ball over the line is the other side\'s', () => {
    const m = alone(0, 6);
    Object.assign(m.ball, { owner: -1, x: 0, y: 7.4, h: .3, vy: 5 });
    m.p[0]!.y = 0;
    let out = false;
    for (let t = 0; t < 60 && !out; t++) for (const e of m.step(NOBODY, DT)) out ||= e.k === K.OUT;
    assert.ok(out);
    assert.equal(m.only, 1);
    assert.ok(Math.abs(m.ball.y) < 7.5);
});

test('the computer plays fair matches that end, with baskets of every kind', () => {
    const won = [0, 0], points = [0, 0], seen = new Set<number>();
    for (let g = 0; g < 24; g++) {
        const m = new K.Basketball(28, 15, g * 991 + 3);
        for (let t = 0; t < 60 * 300 && !m.over(); t++) {
            for (const e of m.step(NOBODY, DT)) seen.add(e.k);
            for (const q of m.p) assert.ok(Math.abs(q.x) <= 14 && Math.abs(q.y) <= 7.5);
        }
        assert.ok(m.over());
        const [a, b] = m.score() as [number, number];
        points[0]! += a; points[1]! += b;
        if (a !== b) won[a > b ? 0 : 1]!++;
    }
    for (const k of [K.TWO, K.THREE, K.SLAM, K.BLOCK, K.STEAL, K.RIM, K.OUT]) assert.ok(seen.has(k), `${k}`);
    assert.ok(Math.min(...won) >= 6, `${won}`);
    assert.ok(points.every((p) => p / 24 > 9 && p / 24 < 26), `${points}`);
});

test('a match goes on from its pack, and refuses what isn\'t one', () => {
    const a = new K.Basketball(28, 15, 5), b = new K.Basketball(28, 15, 1);
    for (let t = 0; t < 900; t++) a.step(NOBODY, DT);
    assert.ok(b.unpack(a.pack()));
    assert.deepEqual(b.pack(), a.pack());
    assert.equal(b.unpack([1, 2]), false);
    assert.equal(b.unpack(a.pack().map(() => NaN)), false);
});

test('on its own page a player moves as on the server, the shot too', () => {
    const m = alone(5.2, 0), page = new K.Basketball(28, 15, 1);
    for (let t = 0; t < 30; t++) m.step(pad(0, 0, 1), DT);
    assert.ok(page.unpack(m.pack()));
    for (let t = 0; t < 40; t++) { const p = pad(0, 0, t < 7 ? 1 : 0); m.step(p, DT); page.lead(0, p[0]!, DT); }
    assert.equal(page.ball.owner, -1);
    assert.ok(Math.hypot(page.ball.x - m.ball.x, page.ball.y - m.ball.y, page.ball.h - m.ball.h) < .35);
});

test('there is a place for everybody, as the lobby counts them', () => {
    assert.equal(K.BASKETBALL.seats, matchSeats('basketmatch'));
    assert.equal(boardMax('basketmatch'), 6);
});
