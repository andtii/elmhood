import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poolGroup, poolJudge, poolRespotEight, poolShotOk, poolSpotAt, type PoolMsg } from './pool.ts';
import { poolBotShot, poolBotStart, poolBotStep } from './poolBot.ts';
import { poolBall, poolCanPlace, poolRack, poolShoot, POOL_FOOT_Y, POOL_R, type PoolBall } from './poolSim.ts';

const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

test('groups: solids 1-7, stripes 9-15', () => {
    assert.deepEqual([0, 1, 7, 8, 9, 15].map(poolGroup), [0, 1, 1, 0, 2, 2]);
});

test('the break: the table stays open, a pot lets the breaker go on, a scratch is a foul', () => {
    let v = poolJudge([0, 0], 0, all, 3, [3, 12], true, true);
    assert.equal(v.foul, '');
    assert.ok(v.again);
    assert.deepEqual(v.groups, [0, 0]);
    v = poolJudge([0, 0], 0, all, 3, [], true, true);
    assert.ok(!v.again && v.foul === '');
    v = poolJudge([0, 0], 0, all, 3, [0], true, true);
    assert.equal(v.foul, 'Vit boll i hål');
    v = poolJudge([0, 0], 0, all, 3, [8], true, true);
    assert.ok(v.spot8 && v.won === -1, 'the eight on the break comes back');
});

test('the first fair pot after the break gives the groups', () => {
    const v = poolJudge([0, 0], 1, all, 11, [11], false, false);
    assert.deepEqual(v.groups, [1, 2]);
    assert.ok(v.again);
    // a pot with a foul decides nothing
    const f = poolJudge([0, 0], 1, all, 8, [11], false, false);
    assert.equal(f.foul, 'Svarta får inte träffas först');
    assert.deepEqual(f.groups, [0, 0]);
});

test('fouls: the wrong ball first, nothing hit, no cushion', () => {
    assert.equal(poolJudge([1, 2], 0, all, 9, [], true, false).foul, 'Fel boll träffad först');
    assert.equal(poolJudge([1, 2], 0, all, -1, [], false, false).foul, 'Ingen boll träffad');
    assert.equal(poolJudge([1, 2], 0, all, 2, [], false, false).foul, 'Ingen boll till vallen');
    assert.equal(poolJudge([1, 2], 0, all, 2, [], true, false).foul, '');
    // a fair shot that pots nothing of mine: the turn goes over
    const v = poolJudge([1, 2], 0, all, 2, [10], true, false);
    assert.ok(v.foul === '' && !v.again);
});

test('the eight: last it wins, early or with a foul it loses', () => {
    const late = [0, 8, 9, 10];         // solids are all down
    assert.equal(poolJudge([1, 2], 0, late, 8, [8], true, false).won, 0);
    assert.equal(poolJudge([1, 2], 0, late, 8, [8, 0], true, false).won, 1, 'with the cue ball');
    assert.equal(poolJudge([1, 2], 0, late, 9, [8], true, false).won, 1, 'a stripe first');
    assert.equal(poolJudge([1, 2], 0, all, 1, [1, 8], true, false).won, 1, 'too early');
    assert.equal(poolJudge([1, 2], 0, late, 9, [], true, false).foul, 'Svarta skulle träffas först');
});

test('practice: always again, a cleared table racks again, the eight comes back', () => {
    let v = poolJudge([0], 0, all, 2, [0], true, false);
    assert.ok(v.again && v.foul !== '');
    v = poolJudge([0], 0, [0, 8, 3], 3, [3], true, false);
    assert.ok(!v.cleared, 'the eight is still there');
    v = poolJudge([0], 0, [0, 8], 8, [8], true, false);
    assert.ok(v.cleared && v.won === -1);
    v = poolJudge([0], 0, [0, 8, 3], 8, [8], true, false);
    assert.ok(v.spot8 && !v.cleared);
});

test('the eight goes back on the foot spot, or next to it when that is taken', () => {
    const balls: PoolBall[] = [poolBall(0, 0, -0.5), poolBall(3, 0, POOL_FOOT_Y)];
    const out = poolRespotEight(balls);
    const e = out.find((b) => b.n === 8)!;
    assert.ok(Math.abs(e.y - POOL_FOOT_Y) >= 2 * POOL_R - 1e-9);
    assert.ok(poolCanPlace(out.filter((b) => b.n !== 8), e.x, e.y, false));
    assert.deepEqual(poolSpotAt([poolBall(0, 0, -0.5)], POOL_FOOT_Y), [0, POOL_FOOT_Y]);
});

test('a shot message must be finite and in range', () => {
    const m = (o: Partial<PoolMsg>): PoolMsg => ({ type: 'pool', action: 'shot', dx: 0, dy: 1, power: 0.5, side: 0, spin: 0, cx: 0, cy: 0, level: 0, ...o });
    assert.ok(poolShotOk(m({})));
    assert.ok(!poolShotOk(m({ dx: 0, dy: 0 })));
    assert.ok(!poolShotOk(m({ power: 1.2 })));
    assert.ok(!poolShotOk(m({ side: -2 })));
    assert.ok(!poolShotOk(m({ dy: NaN })));
    assert.ok(!poolShotOk(m({ cx: Infinity })));
});

/** The computer plays a frame against itself; how many shots, who won. */
function frame(level: number, seed: number): { shots: number; won: number; steps: number } {
    let balls = poolRack(seed);
    let groups = [0, 0], turn = 0, inHand = false, kitchen = true, isBreak = true, steps = 0;
    for (let shot = 1; shot <= 120; shot++) {
        const s = poolBotStart(balls, groups[turn], groups[1 - turn], level, inHand || kitchen, kitchen, seed * 1000 + shot);
        while (!s.done) steps += poolBotStep(s, 3000);
        const p = poolBotShot(s);
        const live = balls.filter((b) => b.hole < 0 && !(p.placed && b.n === 0));
        if (p.placed || !live.some((b) => b.n === 0)) live.push(poolBall(0, p.cx, p.cy));
        const before = live.map((b) => b.n);
        const r = poolShoot(live, p.cue);
        const v = poolJudge(turn === 0 ? groups : [groups[1], groups[0]], 0, before, r.first, r.potted, r.rail, isBreak);
        groups = turn === 0 ? v.groups : [v.groups[1], v.groups[0]];
        if (v.won >= 0) return { shots: shot, won: v.won === 0 ? turn : 1 - turn, steps };
        balls = v.spot8 ? poolRespotEight(r.balls) : r.balls;
        inHand = v.foul !== '';
        if (inHand) balls = balls.filter((b) => b.n !== 0);
        kitchen = false;
        isBreak = false;
        if (!v.again) turn = 1 - turn;
    }
    return { shots: 120, won: -1, steps };
}

test('the computer finishes a frame against itself, the strong one in fewer shots', () => {
    let hard = 0, easy = 0;
    for (const seed of [1, 2, 3]) {
        const h = frame(4, seed), e = frame(2, seed);
        assert.ok(h.won >= 0, `level 4, seed ${seed}: ${h.shots} shots`);
        if (process.env.POOL_VERBOSE) console.log(seed, h, e);
        hard += h.shots;
        easy += e.shots;
    }
    assert.ok(hard < easy, `hard ${hard} shots, easy ${easy}`);
});

test('the computer thinks within its budget: one search costs at most some 60 000 steps', () => {
    const balls = poolShoot(poolRack(4), { dx: 0.01, dy: 1, power: 1, side: 0, spin: 0 }).balls;
    const s = poolBotStart(balls, 0, 0, 4, false, false, 5);
    let pieces = 0, used = 0;
    while (!s.done) {
        const u = poolBotStep(s, 2000);
        assert.ok(u <= 2001, `a piece uses its budget: ${u}`);
        used += u;
        pieces++;
    }
    assert.ok(used < 60000, `${used} steps in ${pieces} pieces`);
    // the same table and seed: the same shot
    const t = poolBotStart(balls, 0, 0, 4, false, false, 5);
    while (!t.done) poolBotStep(t, 777);
    assert.deepEqual(poolBotShot(t), poolBotShot(s));
});

test('the beginner misses like a beginner: it pots far less than the strong one', () => {
    let beginner = 0, strong = 0;
    for (const seed of [11, 12, 13, 14]) {
        const after = poolShoot(poolRack(seed), { dx: 0.01, dy: 1, power: 1, side: 0, spin: 0 }).balls;
        for (let k = 0; k < 6; k++) {
            const pot = (level: number) => {
                const s = poolBotStart(after, 0, 0, level, false, false, seed * 10 + k);
                while (!s.done) poolBotStep(s, 4000);
                const p = poolBotShot(s), live = after.filter((b) => b.hole < 0);
                return poolShoot(live.map((b) => ({ ...b })), p.cue).potted.filter((n) => n !== 0).length;
            };
            beginner += pot(1);
            strong += pot(4);
        }
    }
    assert.ok(beginner * 2 <= strong, `beginner ${beginner}, strong ${strong}`);
});
