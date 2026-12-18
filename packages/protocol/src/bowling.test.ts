import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bowlAt, bowlBotCue, bowlFrames, bowlMarks, bowlSplit, bowlThrowOk, bowlTotal, bowlWinner, type BowlMsg } from './bowling.ts';
import { bowlAim, bowlPath, bowlPinsAt, bowlRack, bowlStanding, bowlThrow, bowlXAt, BOWL_HEAD, BOWL_HW, type BowlCue } from './bowlingSim.ts';
import { bowlSummary } from './bowlingCheck.ts';
import { BOWL_FIXTURE } from './bowlingCheck.fixture.ts';

const cue = (o: Partial<BowlCue>): BowlCue => ({ x: 0, dx: 0, dy: 1, power: 0.7, spin: 0, weight: 12, bumpers: 0, ...o });

test('the score: strikes, spares, open frames and the tenth', () => {
    assert.equal(bowlTotal(Array(12).fill(10)), 300);
    assert.equal(bowlTotal(Array(20).fill(0)), 0);
    assert.equal(bowlTotal(Array(21).fill(5)), 150);
    assert.deepEqual(bowlFrames([10, 7, 3, 9, 0]).slice(0, 4), [20, 39, 48, -1]);
    assert.deepEqual(bowlFrames([10, 7]).slice(0, 2), [-1, -1]);
    // what is bowled of an open frame counts as it stands
    assert.equal(bowlTotal([10, 7]), 17);
    assert.equal(bowlTotal([3, 4, 5]), 12);
    // the tenth: strike, strike, strike; a spare and one more; an open frame ends it
    const nine = Array(18).fill(0);
    assert.equal(bowlTotal([...nine, 10, 10, 10]), 30);
    assert.equal(bowlTotal([...nine, 6, 4, 7]), 17);
    assert.equal(bowlAt([...nine, 6, 3]).done, true);
    assert.deepEqual(bowlAt([...nine, 6, 4]), { frame: 9, ball: 2, fresh: true, done: false });
    assert.deepEqual(bowlAt([...nine, 10, 4]), { frame: 9, ball: 2, fresh: false, done: false });
    assert.deepEqual(bowlAt([...nine, 10]), { frame: 9, ball: 1, fresh: true, done: false });
    assert.deepEqual(bowlAt([10, 3]), { frame: 1, ball: 1, fresh: false, done: false });
    assert.deepEqual(bowlAt([]), { frame: 0, ball: 0, fresh: true, done: false });
});

test('the sheet shows X, / and -', () => {
    const m = bowlMarks([10, 7, 3, 0, 9, ...Array(12).fill(0), 10, 10, 6]);
    assert.deepEqual(m.slice(0, 6), ['', 'X', '7', '/', '-', '9']);
    assert.deepEqual(m.slice(18), ['X', 'X', '6']);
    assert.deepEqual(bowlMarks([...Array(18).fill(0), 3, 7, 10]).slice(18), ['3', '/', 'X']);
});

test('a split: the head pin down and a gap between what stands', () => {
    assert.equal(bowlSplit([7, 10]), true);
    assert.equal(bowlSplit([4, 6]), true);
    assert.equal(bowlSplit([2, 4, 5]), false);
    assert.equal(bowlSplit([1, 7]), false);
    assert.equal(bowlSplit([10]), false);
});

test('the winner, or a draw', () => {
    assert.equal(bowlWinner([120, 98]), 0);
    assert.equal(bowlWinner([88, 120, 95]), 1);
    assert.equal(bowlWinner([100, 100]), -1);
});

test('a throw goes down the lane: straight stays straight, spin hooks on the dry end', () => {
    assert.ok(Math.abs(bowlXAt(cue({}), BOWL_HEAD)) < 1e-9);
    const left = bowlXAt(cue({ spin: -1, x: 0.3 }), BOWL_HEAD);
    assert.ok(left < 0.3 - 0.4, `${left}`);
    // as much hook for a slow ball as for a fast one (by the distance)
    const slow = bowlXAt(cue({ spin: -1, x: 0.3, power: 0.2 }), BOWL_HEAD), fast = bowlXAt(cue({ spin: -1, x: 0.3, power: 1 }), BOWL_HEAD);
    assert.ok(Math.abs(slow - fast) < 0.15, `${slow} ${fast}`);
    // the aim finds the line to a spot
    const c = cue({ spin: -0.6, x: 0.3 });
    c.dx = bowlAim(c, 0.06, BOWL_HEAD - 0.12);
    assert.ok(Math.abs(bowlXAt(c, BOWL_HEAD - 0.12) - 0.06) < 0.01);
    assert.ok(bowlPath(c, BOWL_HEAD, 30).length > 10);
});

test('into the gutter without bumpers, turned back with them', () => {
    const g = bowlThrow(bowlRack(), cue({ x: 0.4, dx: 0.05 }));
    assert.equal(g.ball.gutter, true);
    assert.equal(bowlStanding(g.pins).length, 10);
    assert.ok(g.hits.some((h) => h.k === 2));
    const b = bowlThrow(bowlRack(), cue({ x: 0.4, dx: 0.05, bumpers: 1 }));
    assert.equal(b.ball.gutter, false);
    assert.ok(b.hits.some((h) => h.k === 5));
    assert.ok(bowlStanding(b.pins).length < 10);
});

test('the pocket strikes more often than not; head on leaves pins', () => {
    let strikes = 0;
    for (let i = 0; i < 9; i++) {
        const c = cue({ x: 0.3, spin: -0.6, power: 0.55 + i * 0.05 });
        c.dx = bowlAim(c, 0.06, BOWL_HEAD - 0.15);
        if (bowlStanding(bowlThrow(bowlRack(), c).pins).length === 0) strikes++;
    }
    assert.ok(strikes >= 5, `${strikes}`);
    const head = bowlThrow(bowlRack(), cue({}));
    assert.ok(bowlStanding(head.pins).length > 0);
});

test('a second ball at what stands', () => {
    const left = bowlPinsAt([[7, -0.4572, BOWL_HEAD + 3 * 0.26396]]);
    const c = cue({ x: -0.3 });
    c.dx = bowlAim(c, -0.4572, BOWL_HEAD + 0.6);
    assert.equal(bowlStanding(bowlThrow(left, c).pins).length, 0);
});

test('only sane throws', () => {
    const m: BowlMsg = { type: 'bowling', action: 'throw', x: 0, dx: 0, dy: 1, power: 0.5, spin: 0, weight: 12, bumpers: 0, level: 0 };
    assert.ok(bowlThrowOk(m));
    assert.ok(!bowlThrowOk({ ...m, weight: 12.5 }));
    assert.ok(!bowlThrowOk({ ...m, weight: 20 }));
    assert.ok(!bowlThrowOk({ ...m, spin: 2 }));
    assert.ok(!bowlThrowOk({ ...m, dy: -1 }));
    assert.ok(!bowlThrowOk({ ...m, x: BOWL_HW }));
    assert.ok(!bowlThrowOk({ ...m, power: NaN }));
});

test('the computer: stronger hits the pocket nearer, and the same seed the same ball', () => {
    const rack = bowlRack().map((p) => ({ n: p.n, x: p.x, y: p.y }));
    assert.deepEqual(bowlBotCue(rack, 3, 5), bowlBotCue(rack, 3, 5));
    let hard = 0, easy = 0;
    for (let s = 0; s < 12; s++) {
        hard += 10 - bowlStanding(bowlThrow(bowlRack(), bowlBotCue(rack, 4, s)).pins).length;
        easy += 10 - bowlStanding(bowlThrow(bowlRack(), bowlBotCue(rack, 1, s)).pins).length;
    }
    assert.ok(hard > easy, `${hard} ${easy}`);
});

test('the simulation gives exactly the fixture (the Velt server checks the same)', () => {
    assert.deepEqual(bowlSummary(), BOWL_FIXTURE);
});
