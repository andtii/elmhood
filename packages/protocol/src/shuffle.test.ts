import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shufBotStart, shufBotStep, shufBotThrow, shufKeep, shufPowerFor, shufScore, shufThrowOk, type ShufMsg } from './shuffle.ts';
import { shufLen, shufLines, shufPuck, shufStart, shufStep, shufThrow, shufValue, SHUF_HW, SHUF_R } from './shuffleSim.ts';
import { shufSummary } from './shuffleCheck.ts';
import { SHUF_FIXTURE } from './shuffleCheck.fixture.ts';

const len = shufLen(4.3), end = len / 2;

test('a throw slides straight and stops; more power, farther', () => {
    const a = shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: 0.5 }).pucks[0]!;
    const b = shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: 0.6 }).pucks[0]!;
    assert.equal(a.x, 0);
    assert.ok(b.y > a.y && a.on && b.on);
    // the power for a spot gets it there within a few centimetres
    const c = shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: shufPowerFor(len, 0.1) }).pucks[0]!;
    assert.ok(Math.abs(end - c.y - 0.1) < 0.03, `${end - c.y}`);
});

test('too hard falls off the end, off the side into the gutter', () => {
    assert.equal(shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: 1 }).pucks[0]!.on, false);
    assert.equal(shufThrow([], len, 0, { x: 0.2, dx: 0.3, dy: 1, power: 0.7 }).pucks[0]!.on, false);
});

test('a puck knocks another off and stays: the hit one goes on along the line', () => {
    const target = shufPuck(1, 0, end - 0.3);
    const r = shufThrow([target], len, 0, { x: 0, dx: 0, dy: 1, power: 0.95 });
    assert.equal(r.pucks[0]!.on, false, 'knocked off the end');
    assert.ok(r.pucks[1]!.on && r.pucks[1]!.y < end, 'the thrower stays');
    assert.ok(r.hits.some((h) => h.k === 0));
});

test('zones: wholly past a line, the hanger 4, short of the foul line nothing', () => {
    const [l3, l2, foul] = shufLines(len) as [number, number, number];
    assert.equal(shufValue(len, end - SHUF_R / 2), 4);
    assert.equal(shufValue(len, end - l3 + SHUF_R + 0.001), 3);
    assert.equal(shufValue(len, end - l3 + SHUF_R - 0.001), 2, 'on the 3 line: the lower');
    assert.equal(shufValue(len, end - l2 + SHUF_R + 0.001), 2);
    assert.equal(shufValue(len, end - foul + SHUF_R + 0.01), 1);
    assert.equal(shufValue(len, end - foul), 0);
    assert.equal(shufValue(len, end + 0.01), 0);
});

test("a round: only the side with the farthest puck scores, for those beyond the other side's best", () => {
    const p = (side: number, e: number) => ({ side, x: 0, y: end - e });
    assert.deepEqual(shufScore(len, [p(0, 0.1), p(0, 0.25), p(1, 0.5), p(0, 1.0)]), [5, 0]);
    assert.deepEqual(shufScore(len, [p(0, 0.1), p(1, 0.02), p(1, 0.8)]), [0, 4]);
    assert.deepEqual(shufScore(len, []), [0, 0]);
});

test('short pucks are taken off after a throw', () => {
    const r = shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: 0.1 });
    assert.equal(shufKeep(len, r.pucks).length, 0);
});

test('a throw message must be sane', () => {
    const m = (o: Partial<ShufMsg>): ShufMsg => ({ type: 'shuffle', action: 'throw', x: 0, dx: 0, dy: 1, power: 0.5, level: 0, ...o });
    assert.ok(shufThrowOk(m({})));
    assert.ok(!shufThrowOk(m({ dy: -1 })));
    assert.ok(!shufThrowOk(m({ power: 2 })));
    assert.ok(!shufThrowOk(m({ x: SHUF_HW + 0.1 })));
    assert.ok(!shufThrowOk(m({ dx: NaN })));
});

test('never through each other: many throws at random keep every puck apart', () => {
    let h = 7;
    const rnd = () => ((h = (h * 48271) % 2147483647) / 2147483647);
    let pucks = shufThrow([], len, 0, { x: 0, dx: 0, dy: 1, power: 0.7 }).pucks;
    for (let k = 0; k < 60; k++) {
        const r = shufThrow(pucks.filter((q) => q.on), len, k % 2, { x: (rnd() - 0.5) * 0.4, dx: (rnd() - 0.5) * 0.1, dy: 1, power: 0.55 + rnd() * 0.3 });
        const on = r.pucks.filter((q) => q.on);
        for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) assert.ok(Math.hypot(on[i]!.x - on[j]!.x, on[i]!.y - on[j]!.y) > 2 * SHUF_R - 1e-4);
        pucks = on.slice(-6);
    }
});

test('the same throw in pieces is the same throw, and the fixture the Velt server checks too', () => {
    const a = shufThrow([shufPuck(1, 0.01, end - 0.4)], len, 0, { x: 0, dx: 0, dy: 1, power: 0.9 });
    const r = shufStart([shufPuck(1, 0.01, end - 0.4)], len, 0, { x: 0, dx: 0, dy: 1, power: 0.9 });
    while (!shufStep(r, 13)) { /* on */ }
    assert.deepEqual(r.pucks, a.pucks);
    assert.deepEqual(shufSummary(), SHUF_FIXTURE);
});

test('the computer scores more the stronger it is', () => {
    const total = (level: number) => {
        let pts = 0;
        for (let seed = 1; seed <= 12; seed++) {
            const s = shufBotStart([], len, 0, level, seed);
            while (!s.done) shufBotStep(s, 5000);
            const r = shufThrow([], len, 0, shufBotThrow(s));
            pts += shufScore(len, shufKeep(len, r.pucks))[0]!;
        }
        return pts;
    };
    const weak = total(1), strong = total(4);
    assert.ok(strong > weak, `strong ${strong}, beginner ${weak}`);
});

test('the computer thinks within its budget, in pieces, and the same table gives the same throw', () => {
    const a = shufBotStart([{ side: 1, x: 0, y: end - 0.3 }], len, 0, 4, 9);
    let pieces = 0;
    while (!a.done) { const u = shufBotStep(a, 700); assert.ok(u <= 701, `${u}`); pieces++; }
    const b = shufBotStart([{ side: 1, x: 0, y: end - 0.3 }], len, 0, 4, 9);
    while (!b.done) shufBotStep(b, 5000);
    assert.ok(pieces > 3);
    assert.deepEqual(shufBotThrow(a), shufBotThrow(b));
});
