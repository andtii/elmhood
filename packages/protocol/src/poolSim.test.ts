import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poolBall, poolCanPlace, poolCopy, poolRack, poolShoot, poolStart, poolStep, POOL_CORNER, POOL_HL, POOL_HW, POOL_MAX_STEPS, POOL_SIDE, POOL_R, type PoolBall } from './poolSim.ts';
import { poolSummary } from './poolCheck.ts';
import { POOL_FIXTURE } from './poolCheck.fixture.ts';

/** On the table: in a pocket, or on the bed, or hanging in a pocket's mouth (where no cushion is). */
const onBed = (b: PoolBall) => {
    if (b.hole >= 0) return true;
    const ax = Math.abs(b.x), ay = Math.abs(b.y), e = 1e-6;
    if (ax > POOL_HW + 0.4 * POOL_R || ay > POOL_HL + 0.4 * POOL_R) return false;
    const pastSide = ax > POOL_HW - POOL_R + e, pastEnd = ay > POOL_HL - POOL_R + e;
    const inCornerMouth = ax > POOL_HW - POOL_CORNER - POOL_R && ay > POOL_HL - POOL_CORNER - POOL_R;
    const inSideMouth = ay < POOL_SIDE + POOL_R;
    return (!pastSide || inCornerMouth || inSideMouth) && (!pastEnd || inCornerMouth);
};

test('a straight shot sends the object ball on along the line, the cue ball stops behind it (stun)', () => {
    // a hard stun: the cue ball slides into the object ball and stops dead
    const r = poolShoot([poolBall(0, 0, -0.3), poolBall(1, 0, -0.2)], { dx: 0, dy: 1, power: 0.35, side: 0, spin: 0 });
    const [c, o] = r.balls;
    assert.equal(r.first, 1);
    assert.ok(Math.abs(c.x) < 1e-9 && Math.abs(o.x) < 1e-9, 'nothing leaves the line');
    assert.ok(c.y > -0.27 && c.y < -0.15, `cue ball near where it struck: ${c.y}`);
});

test('draw brings the cue ball back, follow runs it on', () => {
    const shot = (spin: number) => poolShoot([poolBall(0, 0, -0.5), poolBall(1, 0, 0)], { dx: 0, dy: 1, power: 0.4, side: 0, spin }).balls[0].y;
    assert.ok(shot(-1) < -0.2, 'draw');
    assert.ok(shot(1) > 0.2, 'follow');
});

test('a ball aimed into a corner goes in', () => {
    const r = poolShoot([poolBall(0, 0.2, 0.5)], { dx: POOL_HW - 0.2, dy: POOL_HL - 0.5, power: 0.3, side: 0, spin: 0 });
    assert.deepEqual(r.potted, [0]);
    assert.equal(r.balls[0].hole, 3);
});

test('off a cushion the angle comes back (no side)', () => {
    // across to the right long rail, 45°: it comes back on the mirrored line
    const r = poolStart([poolBall(0, 0, -0.4)], { dx: 1, dy: 1, power: 0.25, side: 0, spin: 1 });
    let hit = -1;
    while (!poolStep(r, 1)) {
        if (hit < 0 && r.hits.some((h) => h.k === 1)) hit = r.steps;
        if (hit >= 0 && r.steps > hit + 40) break;
    }
    const b = r.balls[0];
    assert.ok(b.vx < 0 && b.vy > 0, 'comes back to the left, still going up the table');
    const out = Math.abs(b.vx) / b.vy;
    assert.ok(out > 0.55 && out < 1.0, `the angle out: ${out}`);
});

test('side spin changes the angle off a cushion', () => {
    const angle = (side: number) => {
        const r = poolStart([poolBall(0, 0, -0.4)], { dx: 1, dy: 1, power: 0.3, side, spin: 1 });
        let hit = -1;
        while (!poolStep(r, 1)) {
            if (hit < 0 && r.hits.some((h) => h.k === 1)) hit = r.steps;
            if (hit >= 0 && r.steps > hit + 20) break;
        }
        return Math.abs(r.balls[0].vx) / r.balls[0].vy;
    };
    assert.notEqual(angle(1), angle(-1));
    assert.ok(Math.abs(angle(1) - angle(-1)) > 0.1);
});

test('a cut sends the object ball along the line of centres', () => {
    // the cue ball meets the object ball half full: the object ball leaves along the line from the
    // cue ball's middle at contact to its own
    const o0 = { x: 0, y: 0 };
    const r = poolStart([poolBall(0, -POOL_R, -0.4), poolBall(1, o0.x, o0.y)], { dx: 0, dy: 1, power: 0.3, side: 0, spin: 0 });
    while (!poolStep(r, 1) && r.first < 0) { /* until the contact */ }
    poolStep(r, 2);
    const o = r.balls[1];
    const sp = Math.hypot(o.vx, o.vy);
    // the line of centres at contact: (R, sqrt(4R^2 - R^2)) normalised = (0.5, 0.866)
    assert.ok(Math.abs(o.vx / sp - 0.5) < 0.03 && Math.abs(o.vy / sp - 0.866) < 0.03, `${o.vx / sp}, ${o.vy / sp}`);
    assert.equal(r.first, 1);
});

test('a full break comes to rest with every ball on the bed or in a pocket', () => {
    for (const seed of [1, 2, 3, 77, 1234]) {
        for (const dx of [-0.03, 0, 0.02]) {
            const r = poolShoot(poolRack(seed), { dx, dy: 1, power: 1, side: 0, spin: 0 });
            assert.ok(r.done && r.steps < POOL_MAX_STEPS, `rest in time (${r.steps})`);
            assert.ok(r.balls.every(onBed), 'nobody through a cushion');
            assert.ok(r.first > 0);
            for (const b of r.balls) assert.ok(b.vx === 0 && b.vy === 0);
        }
    }
});

test('a rack: fifteen in a triangle, the eight in the middle, one solid and one stripe at the back corners', () => {
    const b = poolRack(5);
    assert.equal(b.length, 16);
    assert.deepEqual(b.map((x) => x.n).sort((p, q) => p - q), [...Array(16).keys()]);
    assert.equal(b[5].n, 8);
    assert.ok((b[11].n < 8) !== (b[15].n < 8));
    assert.notDeepEqual(poolRack(5).map((x) => x.n), poolRack(6).map((x) => x.n));
    assert.deepEqual(poolRack(5), poolRack(5));
});

test('no ball goes through a cushion: many shots at random', () => {
    let h = 12345;
    const rnd = () => ((h = (h * 48271) % 2147483647) / 2147483647);
    for (let k = 0; k < 120; k++) {
        const balls = poolRack(k);
        balls[0].x = (rnd() - 0.5) * 0.8;
        const r = poolShoot(balls, { dx: rnd() - 0.5, dy: rnd() - 0.3, power: rnd(), side: rnd() * 2 - 1, spin: rnd() * 2 - 1 });
        assert.ok(r.balls.every(onBed), `shot ${k}`);
        assert.ok(r.done);
    }
});

test('the same shot gives the same table, bit for bit', () => {
    const a = poolShoot(poolRack(9), { dx: 0.013, dy: 1, power: 0.97, side: 0.2, spin: -0.3 });
    const b = poolRack(9);
    const run = poolStart(poolCopy(b), { dx: 0.013, dy: 1, power: 0.97, side: 0.2, spin: -0.3 });
    while (!poolStep(run, 7)) { /* in pieces, as the server runs it */ }
    assert.deepEqual(run.balls, a.balls);
    assert.deepEqual(run.potted, a.potted);
    assert.equal(run.steps, a.steps);
});

test('the cue ball is placed only on the bed, clear of the balls, behind the head string on a break', () => {
    const balls = poolRack(1);
    assert.ok(poolCanPlace(balls, 0, -0.6, true));
    assert.ok(!poolCanPlace(balls, 0, 0, true), 'past the head string');
    assert.ok(poolCanPlace(balls, 0, 0, false));
    assert.ok(!poolCanPlace(balls, balls[1].x + POOL_R, balls[1].y, false), 'on a ball');
    assert.ok(!poolCanPlace(balls, POOL_HW, 0, false), 'in the cushion');
    assert.ok(!poolCanPlace(balls, NaN, 0, false));
});

test('the shots the Velt server runs too give the fixture exactly', () => {
    assert.deepEqual(poolSummary(), POOL_FIXTURE);
});

test('a ball that comes to rest past a pocket mouth, over the hole, falls in', () => {
    // past the line from jaw to jaw of a corner, and of a side pocket: in
    const corner = poolShoot([poolBall(0, 0, 0), poolBall(1, POOL_HW - 0.01, -POOL_HL + 0.012)], { dx: 0, dy: 1, power: 0, side: 0, spin: 0 });
    assert.deepEqual(corner.potted, [1]);
    assert.equal(corner.balls[1].hole, 1);
    const side = poolShoot([poolBall(0, 0, 0), poolBall(9, -POOL_HW - 0.005, 0.01)], { dx: 0, dy: 1, power: 0, side: 0, spin: 0 });
    assert.deepEqual(side.potted, [9]);
    assert.equal(side.balls[1].hole, 4);
    // in the mouth but short of that line it stays on the table, as one resting against a jaw
    const jaw = poolShoot([poolBall(0, 0, 0), poolBall(1, POOL_HW - POOL_R, POOL_HL - POOL_CORNER + 0.01)], { dx: 0, dy: 1, power: 0, side: 0, spin: 0 });
    assert.deepEqual(jaw.potted, []);
});

test('the cue ball rolled slowly into a corner never rests in its mouth: it is on the bed or in', () => {
    // these used to stop between the jaws, drawn on the black hole and played on from there
    const a = (35.5 * Math.PI) / 180;
    for (let p = 0.12; p < 0.145; p += 0.006) {
        const r = poolShoot([poolBall(0, POOL_HW - 0.5, POOL_HL - 0.6)], { dx: Math.sin(a), dy: Math.cos(a), power: p, side: 0, spin: 0 });
        const c = r.balls[0];
        assert.ok(c.hole >= 0 || Math.abs(c.x) + Math.abs(c.y) <= POOL_HW + POOL_HL - POOL_CORNER, `power ${p.toFixed(3)}: rests at ${c.x.toFixed(3)}, ${c.y.toFixed(3)}`);
        if (c.hole >= 0) assert.deepEqual(r.potted, [0]);
    }
});
