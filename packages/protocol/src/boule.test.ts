import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    bouleAllot, bouleBest, bouleBotStart, bouleBotStep, bouleBotThrow, bouleHw, bouleJackPlace, bouleKeep, bouleLeader, bouleLen,
    bouleNext, boulePowerFor, bouleScore, bouleThrowOk, bouleWobble, jackRange, type BouleMsg, type BouleSpot,
} from './boule.ts';
import { bouleBall, bouleThrow, circleY, BOULE_R } from './bouleSim.ts';
import { bouleSummary } from './bouleCheck.ts';
import { BOULE_FIXTURE } from './bouleCheck.fixture.ts';

const len = bouleLen(13.1), hw = bouleHw(3.7), cy = circleY(len);
const straight = (power: number, loft: number, spin = 0) => ({ dx: 0, dy: 1, power, loft, spin });
const jack = (x: number, y: number): BouleSpot => ({ kind: 1, side: -1, x, y });
const ball = (side: number, x: number, y: number): BouleSpot => ({ kind: 0, side, x, y });

test('more power goes farther, about as far whatever the loft', () => {
    for (const loft of [0, 0.5, 1]) {
        const a = bouleThrow([], len, hw, 0, 0, straight(0.4, loft)).balls[0]!;
        const b = bouleThrow([], len, hw, 0, 0, straight(0.6, loft)).balls[0]!;
        assert.ok(b.y > a.y + 1.5 && a.on && b.on, `${loft}: ${a.y} ${b.y}`);
        // the power for a length gets near it
        const c = bouleThrow([], len, hw, 0, 0, straight(boulePowerFor(len, 7), loft)).balls[0]!;
        assert.ok(Math.abs(c.y - cy - 7) < 0.6, `${loft}: ${c.y - cy}`);
    }
});

test('a lob lands near where it stops, a roll far short of it; it hops a little', () => {
    const lob = bouleThrow([], len, hw, 0, 0, straight(0.5, 1));
    const roll = bouleThrow([], len, hw, 0, 0, straight(0.5, 0));
    const firstLanding = (r: typeof lob) => r.hits.find((h) => h.k === 1)!.t;
    assert.ok(firstLanding(lob) > firstLanding(roll));
    assert.ok(lob.hits.filter((h) => h.k === 1).length >= 2, 'a hop: it lands twice');
});

test('skruv bends the roll to its side', () => {
    const r = bouleThrow([], len, hw, 0, 0, straight(0.5, 0.1, 1)).balls[0]!;
    const l = bouleThrow([], len, hw, 0, 0, straight(0.5, 0.1, -1)).balls[0]!;
    assert.ok(r.x > 0.1 && l.x < -0.1, `${r.x} ${l.x}`);
});

test('the board sends a rolling ball back, one flying over it is out', () => {
    const rolled = bouleThrow([], len, hw, 0, 0, straight(1, 0)).balls[0]!;
    assert.ok(rolled.on && rolled.y < len / 2, 'it stays in');
    const flown = bouleThrow([], len, hw, 0, 0, { dx: 0.5, dy: 1, power: 1, loft: 0.6, spin: 0 });
    assert.equal(flown.balls[0]!.on, false);
    assert.ok(flown.hits.some((h) => h.k === 3));
});

test('a boule knocks the light jack far; a lob lands on a ball and knocks it away', () => {
    const j = bouleBall(1, -1, 0, cy + 6);
    const r = bouleThrow([j], len, hw, 0, 0, straight(boulePowerFor(len, 7.5), 0.1));
    assert.ok(r.balls[0]!.y > cy + 7, `the jack went ${r.balls[0]!.y - cy}`);
    assert.ok(r.hits.some((h) => h.k === 0 && h.j === 1));
    // a carreau: down on the ball from above
    let hit = false;
    for (let p = 0.38; p < 0.6 && !hit; p += 0.005) {
        const target = bouleBall(0, 1, 0, cy + 5);
        const s = bouleThrow([target], len, hw, 0, 0, straight(p, 1));
        hit = s.hits.some((h) => h.k === 0) && Math.abs(s.balls[0]!.y - (cy + 5)) > 2 * BOULE_R;
    }
    assert.ok(hit, 'some lob lands on it and moves it');
});

test('the same throw comes out the same, here and on the server (the fixture)', () => {
    assert.deepEqual(bouleSummary(), BOULE_FIXTURE);
});

test('balls a side: 3 each one against one, 4 a team, 2 each for three or four alone', () => {
    assert.deepEqual(bouleAllot([1, 1]), [3, 3]);
    assert.deepEqual(bouleAllot([1]), [3]);
    assert.deepEqual(bouleAllot([2, 2]), [4, 4]);
    assert.deepEqual(bouleAllot([2, 1]), [4, 4]);
    assert.deepEqual(bouleAllot([1, 1, 1]), [2, 2, 2]);
    assert.deepEqual(bouleAllot([1, 1, 1, 1]), [2, 2, 2, 2]);
});

test('the nearest side scores a point for each ball nearer than every other side\'s best', () => {
    const spots = [jack(0, 5), ball(0, 0, 5.1), ball(0, 0.15, 5), ball(1, 0, 5.3), ball(0, 1, 5), ball(2, 0, 5.4)];
    assert.equal(bouleLeader(spots, 3), 0);
    assert.deepEqual(bouleScore(spots, 3), [2, 0, 0]);
    assert.deepEqual(bouleScore([jack(0, 5)], 2), [0, 0]);
    assert.equal(bouleBest(spots, 1), bouleBest([jack(0, 5), ball(1, 0, 5.3)], 1));
});

test('who throws: the jack side first, then the side lying farthest, the nearest only when nobody else can', () => {
    const j = jack(0, 5);
    assert.equal(bouleNext([j], [3, 3], 0, 1), 1);
    // side 1 threw and lies nearest: side 0 throws
    assert.equal(bouleNext([j, ball(1, 0, 5.2)], [3, 2], 1, 1), 0);
    // side 0 has no balls left: side 1 throws on though it lies nearest
    assert.equal(bouleNext([j, ball(1, 0, 5.2)], [0, 2], 4, 1), 1);
    // three alone: of those not lying nearest, the one farthest (no ball counts as farthest)
    assert.equal(bouleNext([j, ball(0, 0, 5.1), ball(1, 0, 6)], [1, 1, 2], 2, 0), 2);
    assert.equal(bouleNext([j, ball(0, 0, 5.1), ball(1, 0, 6), ball(2, 0, 5.5)], [1, 1, 1], 3, 0), 1);
    assert.equal(bouleNext([j], [0, 0], 6, 0), -1);
});

test('the jack is put back inside its range, or in the middle when it went out', () => {
    const r = jackRange(len);
    assert.ok(r[0] >= 4 && r[1] <= 10 && r[1] - r[0] >= 3);
    assert.deepEqual(bouleJackPlace(len, hw, 0.2, cy + 7, true), [0.2, cy + 7, 0]);
    const short = bouleJackPlace(len, hw, 0, cy + 2, true);
    assert.equal(short[1], cy + r[0]);
    assert.equal(short[2], 1);
    assert.equal(bouleJackPlace(len, hw, hw - 0.05, cy + 7, true)[0], hw - 0.4);
    assert.equal(bouleJackPlace(len, hw, 0, 0, false)[2], 2);
});

test('a throw that makes no sense is refused', () => {
    const m: BouleMsg = { type: 'boule', action: 'throw', dx: 0, dy: 1, power: 0.5, loft: 0.5, spin: 0, level: 0 };
    assert.ok(bouleThrowOk(m));
    assert.ok(!bouleThrowOk({ ...m, dy: -1 }));
    assert.ok(!bouleThrowOk({ ...m, power: 1.2 }));
    assert.ok(!bouleThrowOk({ ...m, spin: Number.NaN }));
});

test('the wobble is small, the same for the same seed', () => {
    const c = straight(0.8, 0.5);
    const a = bouleWobble(c, 7, 0.017, 0.03), b = bouleWobble(c, 7, 0.017, 0.03);
    assert.deepEqual(a, b);
    assert.ok(Math.abs(a.power - 0.8) <= 0.03 && Math.abs(a.dx) <= 0.02);
});

/** The computer's whole search at once. */
function botThrow(spots: BouleSpot[], side: number, kind: number, level: number, seed: number) {
    const s = bouleBotStart(spots, len, hw, side, kind, 2, level, seed);
    while (!s.done) bouleBotStep(s, 3000);
    return bouleBotThrow(s);
}

test('the computer throws the jack into its range and points near it; Svår nearer than Nybörjare', () => {
    const r = jackRange(len);
    const jr = bouleThrow([], len, hw, 1, -1, botThrow([], 1, 1, 2, 3)).balls[0]!;
    assert.ok(jr.y - cy > r[0] - 0.5 && jr.y - cy < r[1] + 0.5, `${jr.y - cy}`);
    const spots = [jack(0.2, cy + 7)];
    let hard = 0, easy = 0;
    for (let seed = 1; seed <= 6; seed++) {
        for (const [level, add] of [[4, 1], [1, -1]] as const) {
            const run = bouleThrow(spots.map((s) => bouleBall(s.kind, s.side, s.x, s.y)), len, hw, 0, 1, botThrow(spots, 1, 0, level, seed));
            const d = bouleBest(bouleKeep(run.balls), 1);
            if (add > 0) hard += d; else easy += d;
        }
    }
    assert.ok(hard / 6 < 0.6, `Svår lies ${hard / 6} m off`);
    assert.ok(hard < easy, `${hard} < ${easy}`);
});

test('the harder strip carries a roll further, a high lob checks on landing', () => {
    const run = (dx: number, loft: number) => bouleThrow([], len, hw, 0, 0, { ...straight(.55, loft), dx });
    const spread = (loft: number) => Math.abs(run(-.09, loft).balls[0]!.y - run(.09, loft).balls[0]!.y);
    assert.ok(spread(.08) > .02);
    assert.ok(spread(.92) < .01);
    assert.deepEqual(run(.09, .92), run(.09, .92));
});
