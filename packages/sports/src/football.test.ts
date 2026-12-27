import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_PAD } from '../../gamekit/src/types.ts';
import { footAim, footEase, FOTBOLL, kickSpot, KICKOFF, touchAhead } from './football.ts';
import { A, B, goalX, newMatch, step, type Match, type TeamRules } from './team.ts';

const r: TeamRules = { ...FOTBOLL, len: 40, wid: 24 }, DT = 1 / 60, HW = r.goalW / 2;
/** (read anew: a step changes it) */
const phase = (m: Match): string => m.phase;
const playing = (seed = 3): Match => { const m = newMatch(r, 6, seed); m.phase = 'play'; return m; };

test('a shot goes for the corner the keeper is farther from, on the side one faces', () => {
    const gx = goalX(r, 0), y = (dir: number, x: number, from: number) => from + Math.tan(dir) * (gx - x);
    assert.ok(y(footAim(8, 0, 0.12, gx, HW, 0), 8, 0) > 0.9);
    assert.ok(y(footAim(8, 0, -0.12, gx, HW, 0), 8, 0) < -0.9);
    // straight at a keeper who stands to one side: the open one
    assert.ok(y(footAim(8, 0, 0, gx, HW, 0.8), 8, 0) < -0.5);
    // always inside the posts while one faces the goal
    for (let f = -1.1; f <= 1.1; f += 0.1) for (const at of [-6, 0, 5]) assert.ok(Math.abs(y(footAim(9, at, Math.atan2(-at, gx - 9) + f, gx, HW, 0), 9, at)) < HW - 0.2, `${f} ${at}`);
    // turned away it goes where one looks
    assert.equal(footAim(0, 0, Math.PI, gx, HW, 0), Math.PI);
});

test('whoever let the goal in kicks off, with room round the ball', () => {
    const m = playing();
    Object.assign(m.ball, { owner: -1, x: goalX(r, 0) - 0.3, y: 0, h: 0, vx: 20, vy: 0 });
    m.k[1]!.y = 3;
    for (let i = 0; i < 60 && phase(m) === 'play'; i++) step(m, [], DT);
    assert.equal(phase(m), 'goal');
    assert.deepEqual(m.score, [1, 0]);
    for (let i = 0; i < 60 * 8 && phase(m) !== 'face'; i++) step(m, [], DT);
    assert.equal(m.kick, 1);
    assert.equal(m.ball.owner, r.team);
    for (const p of m.p.filter((q) => q.team === 0)) assert.ok(Math.hypot(p.x, p.y) >= KICKOFF);
    assert.ok(kickSpot(r, 0, true)[0]! < 1);
});

test('a goal stays in the net, wherever it went in', () => {
    for (const [y, vy] of [[1.8, 9], [-1.7, -12], [0, 0], [1, -15]] as const) {
        const m = playing();
        Object.assign(m.ball, { owner: -1, x: goalX(r, 0) - 0.3, y, h: 0, vx: 24, vy });
        m.k[1]!.y = y > 0 ? -5 : 5;
        for (let i = 0; i < 170; i++) {
            step(m, [], DT);
            if (phase(m) !== 'goal') continue;
            assert.ok(m.ball.x > goalX(r, 0) && m.ball.x < goalX(r, 0) + r.goalD && Math.abs(m.ball.y) < HW, `${y} ${vy}`);
        }
        assert.deepEqual(m.score, [1, 0]);
    }
});

test('the scoring side runs off to cheer, inside the boards', () => {
    const m = playing();
    Object.assign(m.ball, { owner: -1, last: 0, x: goalX(r, 0) - 0.3, y: 0, h: 0, vx: 20, vy: 0 });
    m.k[1]!.y = 3;
    const from = m.p.map((p) => [p.x, p.y]);
    let far = 0;
    for (let i = 0; i < 200 && phase(m) !== 'face'; i++) {
        step(m, [], DT);
        if (phase(m) === 'goal') far = Math.max(far, Math.hypot(m.p[0]!.x - from[0]![0]!, m.p[0]!.y - from[0]![1]!));
        for (const p of m.p) assert.ok(Math.abs(p.x) < r.len / 2 && Math.abs(p.y) < r.wid / 2);
    }
    assert.ok(far > 4);
});

test('a team mate gets the pass with nobody else picked on the way, and sends it on at the first touch', () => {
    const m = playing();
    Object.assign(m.p[0]!, { x: 0, y: 0, face: 0 }); Object.assign(m.p[1]!, { x: 7, y: 0, face: 0 }); Object.assign(m.p[2]!, { x: -6, y: 6 });
    for (const p of m.p.filter((q) => q.team === 1)) Object.assign(p, { x: -12, y: 9 });
    Object.assign(m.ball, { owner: 0, x: 0.42, y: 0 });
    step(m, [{ ...NO_PAD, b: B }], DT);
    assert.equal(m.ctl[0], 1);
    let passes = 0;
    // the pass button let go and pressed again while it rolls
    step(m, [NO_PAD], DT);
    for (let i = 0; i < 90; i++) { step(m, [{ mx: -1, my: 0, b: B }], DT); passes += m.events.filter((e) => e.k === 'pass').length; if (!passes) assert.equal(m.ctl[0], 1); }
    assert.ok(passes >= 1);
});

test('a tackle wins the ball clean, and cannot be pressed for ever', () => {
    const m = playing();
    Object.assign(m.p[0]!, { x: 6, y: 0, face: 0 }); Object.assign(m.p[3]!, { x: 7.4, y: 0, face: Math.PI });
    Object.assign(m.ball, { owner: 3, x: 6.9, y: 0 });
    step(m, [{ ...NO_PAD, b: B }, NO_PAD], DT);
    for (let i = 0; i < 15 && m.ball.owner !== 0; i++) step(m, [NO_PAD, NO_PAD], DT);
    assert.equal(m.ball.owner, 0);
    const t = playing();
    let lunges = 0;
    Object.assign(t.ball, { owner: -1, x: 15, y: -8 });
    for (let i = 0; i < 300; i++) { const was = t.p[t.ctl[0]!]!.stamina; step(t, [{ ...NO_PAD, b: i % 2 ? B : 0 }], DT); if (t.p[t.ctl[0]!]!.stamina < was - 0.1) lunges++; }
    assert.ok(lunges < 16, `${lunges}`);
});

test('the ball is touched on ahead as one runs, and lies still when one stands', () => {
    assert.equal(touchAhead(0, 1.23), 0);
    let most = 0;
    for (let t = 0; t < 2; t += 0.01) most = Math.max(most, touchAhead(8, t));
    assert.ok(most > 0.35 && most < 0.6);
});

test('the computer goes easier on people who are behind, and never plays dead', () => {
    assert.ok(footEase(-3, 60) < footEase(0, 60) && footEase(0, 60) < footEase(3, 60));
    assert.ok(footEase(-9, 60) >= 0.3);
    assert.ok(footEase(0, 0) < footEase(0, 15) && footEase(0, 15) < footEase(0, 30));
});

test('one who only chases, runs at goal and shoots beats the computer, but not without a fight', () => {
    let mine = 0, theirs = 0;
    for (let s = 1; s <= 6; s++) {
        const m = newMatch({ ...r, seconds: 180 }, 6, s);
        let pad = NO_PAD;
        for (let i = 0; i < 60 * 260 && phase(m) !== 'over'; i++) {
            // (as quick as a person: it looks four times a second)
            if (i % 15 === 0) {
                const p = m.p[m.ctl[0]!]!, has = m.ball.owner === m.ctl[0], near = goalX(r, 0) - p.x < 9;
                const tx = has ? goalX(r, 0) : m.ball.x, ty = has ? 0 : m.ball.y, d = Math.max(0.1, Math.hypot(tx - p.x, ty - p.y));
                pad = { mx: (tx - p.x) / d, my: (ty - p.y) / d, b: has && near && p.charge < 0.5 ? A : 0 };
            }
            step(m, [pad], DT);
        }
        mine += m.score[0]; theirs += m.score[1];
    }
    assert.ok(mine > theirs, `${mine}-${theirs}`);
    assert.ok(theirs > 3, `${mine}-${theirs}`);
});
