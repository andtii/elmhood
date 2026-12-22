import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pad } from '../../gamekit/src/types.ts';
import {
    DUBBEL, EV_HIT, EV_SERVE, EV_SKAR, EV_SKRUV, EV_SMASH, P_OVER, RUND, SINGEL, SIDE_MOST, SKRUV, S_OUT, SPRINT_B,
    W_LONG, W_NET, W_SERVE, facing, newPingis, stepPingis, type PMatch,
} from './pingis.ts';
import { PINGIS_GAMES, PingisPlay } from './pingisPlay.ts';

const DT = 1 / 60;
const HITS = new Set([EV_HIT, EV_SKRUV, EV_SKAR, EV_SMASH]);

/** A made-up child at seat `i`: moves the hand to where the ball is, `slow` s late, pressing `b`. */
function child(m: PMatch, i: number, b = 0, still = false): Pad {
    const q = m.p[i]!, f = facing(q.end);
    if (still) return { mx: 0, my: 0, b };
    const coming = m.ball.vx * f < 0 && !m.held;
    const y = coming ? m.ball.y : 0;
    return { mx: Math.max(-1, Math.min(1, y / (SIDE_MOST * f))), my: 0, b };
}

type Run = { m: PMatch; seconds: number; hits: number[]; faults: { who: number; why: number }[]; serves: number };
function play(m: PMatch, padFor: (m: PMatch, t: number) => (Pad | null)[], most = 1800): Run {
    const out: Run = { m, seconds: 0, hits: [], faults: [], serves: 0 };
    for (let t = 0; t < most / DT && m.phase !== P_OVER; t++) {
        const lost = m.lost;
        stepPingis(m, padFor(m, t), DT);
        for (const e of m.events) {
            if (HITS.has(e.k)) out.hits.push(e.who);
            if (e.k === EV_SERVE) { out.serves++; out.hits.push(-1 - e.who); }
        }
        if (m.phase === 2 && (m.lost !== lost || m.events.some((e) => e.k === 7))) {
            if (m.events.some((e) => e.k === 7)) out.faults.push({ who: m.lost, why: m.why });
        }
        out.seconds += DT;
    }
    return out;
}

test('computer against computer: a game of singel ends to 11, two clear, in a few minutes', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const r = play(newPingis(SINGEL, seed), () => [null, null]);
        assert.equal(r.m.phase, P_OVER, `seed ${seed} ended`);
        const [a, b] = r.m.score as [number, number];
        assert.ok(Math.max(a, b) >= 11 && (Math.abs(a - b) >= 2 || Math.max(a, b) === 15), `seed ${seed}: ${a}-${b}`);
        assert.ok(r.seconds < 600, `seed ${seed}: ${r.seconds} s`);
        // the computer's serves are always good
        assert.equal(r.faults.filter((f) => f.why === W_SERVE).length, 0, `seed ${seed}: serve faults`);
    }
});

/** A child with a reaction time: the hand goes where the ball was `lag` s ago. */
function lagged(lag: number) {
    const seen: number[] = [];
    return (m: PMatch): Pad => {
        const q = m.p[0]!, f = facing(q.end);
        seen.push(m.ball.vx * f < 0 && !m.held ? m.ball.y : 0);
        const y = seen[Math.max(0, seen.length - 1 - Math.round(lag * 60))]!;
        return { mx: Math.max(-1, Math.min(1, y / (SIDE_MOST * f))), my: 0, b: 0 };
    };
}

test('a quick child wins nearly every game against the kind computer, a slow one most, one who never moves none', () => {
    let quick = 0, slow = 0, still = 0, secs = 0;
    for (let seed = 1; seed <= 24; seed++) {
        const r = play(newPingis(SINGEL, seed), (m) => [child(m, 0), null]);
        if (r.m.winner === 0) quick++;
        secs += r.seconds;
        // a plain shot never goes into the net or out, nor a plain serve
        assert.equal(r.faults.filter((f) => f.who === 0 && (f.why === W_NET || f.why === W_LONG || f.why === W_SERVE)).length, 0, `seed ${seed}: the child's plain shots`);
        const lag = lagged(0.6);
        const l = play(newPingis(SINGEL, seed), (m) => [lag(m), null]);
        if (l.m.winner === 0) slow++;
        const s = play(newPingis(SINGEL, seed), (m) => [child(m, 0, 0, true), null]);
        if (s.m.winner === 0) still++;
    }
    assert.ok(quick >= 20, `quick: won ${quick} of 24`);
    assert.ok(slow >= 12 && slow <= 23, `slow: won ${slow} of 24`);
    assert.equal(still, 0);
    assert.ok(secs / 24 < 300, `a game lasts ${Math.round(secs / 24)} s`);
});

test('Skruv is harder for the computer to return, but can go wrong', () => {
    let wins = 0, ownFaults = 0, games = 0;
    for (let seed = 1; seed <= 16; seed++) {
        const r = play(newPingis(SINGEL, seed), (m) => [child(m, 0, SKRUV), null]);
        games++;
        if (r.m.winner === 0) wins++;
        ownFaults += r.faults.filter((f) => f.who === 0 && (f.why === W_NET || f.why === W_LONG)).length;
    }
    assert.ok(wins >= 10, `wins ${wins}`);
    assert.ok(ownFaults > 0, 'hard shots miss now and then');
    assert.ok(ownFaults < games * 8, `own faults ${ownFaults}`);
});

test('dubbel: partners hit every other ball in the order server, receiver, their partners', () => {
    const r = play(newPingis(DUBBEL, 3), () => [null, null, null, null]);
    assert.equal(r.m.phase, P_OVER);
    // within each rally, sides alternate and the same player never hits twice in a row
    let prev = -1;
    for (const w of r.hits) {
        // a serve by s is -1 - s: then the receiver, the server's partner, the receiver's partner, the server
        if (w >= 0) assert.notEqual(w, prev);
        if (w >= 0 && prev >= 0) assert.notEqual(w % 2, prev % 2, 'the sides take turns');
        if (w >= 0 && prev < -0.5) assert.notEqual(w % 2, (-1 - prev) % 2);
        prev = w;
    }
    assert.equal(new Set(r.hits.filter((w) => w >= 0)).size, 4, 'all four hit');
});

test('rundpingis with six: they run round, lose lives, two play a final, one wins', () => {
    for (let seed = 1; seed <= 10; seed++) {
        const m = newPingis(RUND, seed);
        let final = false;
        const r = play(m, (mm) => { if (mm.finalists.length) final = true; return [null, null, null, null, null, null]; });
        assert.equal(r.m.phase, P_OVER, `seed ${seed}`);
        assert.ok(final, 'a final');
        assert.ok(r.m.winner >= 0);
        assert.equal(r.m.p.filter((p) => p.st === S_OUT).length >= 4, true);
        assert.ok(r.seconds < 900, `${r.seconds} s`);
    }
});

test('rundpingis: a child who follows the ball and sprints stays in a good while', () => {
    let rounds = 0;
    for (let seed = 1; seed <= 10; seed++) {
        const m = newPingis(RUND, seed);
        const r = play(m, (mm) => [child(mm, 0, SPRINT_B), null, null, null, null, null]);
        // hits by the child before going out
        rounds += r.hits.filter((w) => w === 0).length;
    }
    assert.ok(rounds / 10 >= 6, `the child hits ${rounds / 10} balls a game`);
});

test('a pack goes on where it was', () => {
    for (const def of PINGIS_GAMES) {
        const a = def.make([], 7) as PingisPlay;
        const pads = Array.from({ length: def.seats }, () => null);
        for (let i = 0; i < 900; i++) a.step(pads, DT);
        const b = def.make([], 7) as PingisPlay;
        assert.equal(b.unpack(a.pack()), true, def.kind);
        assert.deepEqual(b.pack(), a.pack());
        assert.equal(b.unpack([1, 2, 3]), false);
    }
    assert.deepEqual(PINGIS_GAMES.map((d) => [d.kind, d.seats]), [['pingis', 2], ['pingis2', 4], ['rundpingis', 6]]);
});

test('reaching to brush a ball gives less precise depth than meeting it squarely', () => {
    function returns(offset: number, b: number) {
        const m = newPingis(SINGEL, 17);
        m.phase = 1;
        m.held = false;
        m.turn = 0;
        m.last = 1;
        m.part = 0;
        m.bounced = 1;
        m.p[0]!.y = offset;
        m.ball = { x: -1.19, y: 0, h: 1.03, vx: -4, vy: 0, vh: .4, sp: 0 };
        stepPingis(m, [{ mx: offset / SIDE_MOST, my: 0, b }, null], DT);
        assert.equal(m.last, 0);
        return m.ball;
    }
    const clean = returns(0, SKRUV);
    const reach = returns(.68, SKRUV);
    assert.ok(clean.sp > .9 && reach.sp > .9);
    assert.notEqual(clean.vh, reach.vh);
});

test('two untouched hands get a rally but cannot block forever', () => {
    const m = newPingis(SINGEL, 9);
    const rest = { mx: 0, my: 0, b: 0 };
    const r = play(m, () => [rest, rest], 20);
    assert.ok(r.hits.length >= 6);
    assert.ok(r.faults.length > 0);
});

test('a passive block of a loop can be smashed after its bounce', () => {
    const m = newPingis(SINGEL, 9);
    const loop = { mx: 0, my: 0, b: SKRUV };
    const block = { mx: 0, my: 0, b: 0 };
    for (let t = 0; t < 60 * 40; t++) {
        stepPingis(m, [loop, block], DT);
        if (m.events.some(e => e.k === EV_SMASH && e.who === 0)) return;
    }
    assert.fail('no smash off a high block');
});
