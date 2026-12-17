import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BK_BOT, BK_HAST, BK_LAG, BK_LETTERS, BK_POANG, BK_ROUND_N, BK_RUNT, bkRound, BK_SHOTS, BK_TO, bkBotCue, bkBotSpot, bkJoin, bkNew, bkRemove, bkSetMode, bkShot, bkShotOk, bkSpotNow, bkSwitch, bkTurn, type BkMsg } from './basket.ts';
import { BK_SPOT_COUNT, bkArc, bkEffective, bkIdealPower, bkPerfect, bkShoot, bkStart, bkStep, bkZone, BK_AFTER_STEPS, BK_BALL_R, BK_RIM_Y } from './basketSim.ts';
import { bkSummary } from './basketCheck.ts';
import { BK_FIXTURE } from './basketCheck.fixture.ts';

test('a shot in the "perfekt" zone goes in from every place; well outside it, not', () => {
    for (let s = 0; s < BK_SPOT_COUNT; s++) {
        const p = bkIdealPower(s), z = bkZone(s);
        for (const k of [-0.9, -0.5, 0, 0.5, 0.9]) assert.equal(bkShoot({ spot: s, aim: 0, power: p + k * z }).made, 1, `place ${s}, ${k}`);
        assert.equal(bkShoot({ spot: s, aim: 0, power: p + 0.12 }).made, -1, `place ${s}, too hard`);
        assert.equal(bkShoot({ spot: s, aim: 0, power: p - 0.12 }).made, -1, `place ${s}, too soft`);
        assert.equal(bkShoot({ spot: s, aim: 0.25, power: p }).made, -1, `place ${s}, wide`);
        assert.ok(bkPerfect(s, p) && !bkPerfect(s, p + z * 1.1));
    }
    // a three needs more power than a shot from close in, and its zone is narrower
    assert.ok(bkIdealPower(7) > bkIdealPower(2) && bkZone(7) < bkZone(0));
});

test('near straight is made straight; a pull in the zone is drawn to its middle', () => {
    const e = bkEffective({ spot: 2, aim: 0.05, power: bkIdealPower(2) + 0.03 });
    assert.ok(Math.abs(e.aim) < 0.006 && Math.abs(e.power - bkIdealPower(2)) < 0.004);
    assert.deepEqual(bkEffective({ spot: 2, aim: 0.2, power: 0.9 }), { spot: 2, aim: 0.2, power: 0.9 });
});

test('the ball bounces off the rim, the board and the floor, and comes to the floor in the end', () => {
    // long off the board
    const r = bkStart({ spot: 2, aim: 0, power: bkIdealPower(2) + 0.12 });
    bkStep(r, 5000, true);
    assert.equal(r.made, -1);
    assert.ok(r.hits.some((h) => h.k === 1 || h.k === 0) && r.hits.some((h) => h.k === 2));
    assert.ok(r.steps <= r.at + BK_AFTER_STEPS && r.ball.y < 1);
    // in: the net's sound, and on through it to the floor
    const s = bkStart(bkEffective({ spot: 7, aim: 0, power: bkIdealPower(7) }));
    bkStep(s, 5000, true);
    assert.equal(s.made, 1);
    assert.ok(s.hits.some((h) => h.k === 3) && s.ball.y < BK_RIM_Y - 1 && s.ball.y >= BK_BALL_R);
});

test('the arc starts in the hands and climbs', () => {
    const a = bkArc({ spot: 7, aim: 0, power: bkIdealPower(7) }, 0.6, 10);
    assert.ok(a.length > 30 && a[1] === 2.15 && a[4]! > a[1]!);
});

test('the simulation gives exactly its summary (the Velt server checks the same)', () => {
    assert.deepEqual(bkSummary(), BK_FIXTURE);
});

test('a shot message must be sane', () => {
    const m = (o: Partial<BkMsg>): BkMsg => ({ type: 'basket', action: 'shot', spot: 2, aim: 0, power: 0.5, mode: 0, level: 0, ...o });
    assert.ok(bkShotOk(m({})));
    for (const bad of [{ spot: 10 }, { spot: 1.5 }, { spot: -1 }, { power: 1.2 }, { aim: NaN }, { power: Infinity }]) assert.ok(!bkShotOk(m(bad)));
});

test('Poängjakt: ten shots each in turn, 2 or 3 points, most points wins', () => {
    const g = bkNew([1, 2, 3], ['ann', 'bo', 'cia']);
    assert.equal(g.mode, BK_POANG);
    for (let i = 0; i < BK_SHOTS * 3; i++) {
        assert.equal(bkTurn(g), [1, 2, 3][i % 3]);
        assert.equal(bkSpotNow(g), -1);
        const who = i % 3;
        bkShot(g, who === 0 ? 7 : 2, who !== 2 || i % 2 === 0);
    }
    assert.ok(g.over);
    assert.deepEqual(g.players.map((p) => p.pts), [30, 20, 10]);
    assert.equal(g.winner, 1);
});

test('alone: ten shots and the points are the result', () => {
    const g = bkNew([1], ['ann']);
    for (let i = 0; i < BK_SHOTS; i++) bkShot(g, 0, i < 4);
    assert.ok(g.over);
    assert.equal(g.why, '8 poäng på 10 skott');
});

test('Runt världen: a basket takes you to the next place; round first wins', () => {
    const g = bkNew([1, 2], ['ann', 'bo']);
    assert.equal(bkSetMode(g, BK_RUNT), '');
    assert.equal(bkSpotNow(g), bkRound(0));
    bkShot(g, bkRound(0), true);            // ann on
    assert.equal(bkTurn(g), 2);
    bkShot(g, bkRound(0), false);           // bo stays
    assert.equal(bkSpotNow(g), bkRound(1));
    for (let i = 1; i < BK_ROUND_N; i++) {
        bkShot(g, bkSpotNow(g), true);
        if (g.over) break;
        bkShot(g, bkSpotNow(g), false);
    }
    assert.ok(g.over);
    assert.equal(g.winner, 1);
});

test('HÄST: a basket must be copied from the same place; four letters and you are out', () => {
    const g = bkNew([1, 2, 3], ['ann', 'bo', 'cia']);
    assert.equal(bkSetMode(g, BK_HAST), '');
    assert.equal(bkSpotNow(g), -1);
    bkShot(g, 8, true);                        // ann leads from the right wing
    assert.equal(bkTurn(g), 2);
    assert.equal(bkSpotNow(g), 8);
    bkShot(g, 8, false);                       // bo: H
    assert.equal(bkTurn(g), 3);
    bkShot(g, 8, true);                        // cia makes it
    assert.equal(bkTurn(g), 2);                // bo leads next
    assert.equal(bkSpotNow(g), -1);
    assert.equal(g.players[1]!.letters, 1);
    // bo misses his own: no letter, the lead goes on to cia
    bkShot(g, 0, false);
    assert.equal(bkTurn(g), 3);
    // cia leads and makes; ann and bo miss, again and again
    for (let k = 0; k < BK_LETTERS; k++) {
        while (bkTurn(g) !== 3 && !g.over) bkShot(g, 0, false);
        if (g.over) break;
        bkShot(g, 4, true);
        if (bkTurn(g) === 1) bkShot(g, 4, false);
        if (bkTurn(g) === 2) bkShot(g, 4, false);
    }
    assert.ok(g.over);
    assert.equal(g.winner, 3);
    assert.ok(g.players[0]!.out && g.players[1]!.out);
});

test('HÄST needs two', () => {
    const g = bkNew([1], ['ann']);
    assert.notEqual(bkSetMode(g, BK_HAST), '');
    assert.equal(g.mode, BK_POANG);
});

test('Lagmatch 2 mot 2: the teams take turns, players in a team too; first to 21', () => {
    const g = bkNew([1, 2, 3, 4], ['ann', 'bo', 'cia', 'dan']);
    assert.equal(g.mode, BK_LAG);
    assert.deepEqual(g.players.map((p) => p.side), [0, 1, 0, 1]);
    const order: number[] = [];
    while (!g.over) {
        order.push(bkTurn(g));
        const side = g.players.find((p) => p.id === bkTurn(g))!.side;
        bkShot(g, side === 0 ? 7 : 2, true);
    }
    assert.deepEqual(order.slice(0, 6), [1, 2, 3, 4, 1, 2]);
    assert.equal(g.winner, 0);
    assert.ok(g.team[0]! >= BK_TO);
});

test('teams can be changed before the first shot, at most two a side', () => {
    const g = bkNew([1, 2, 3], ['ann', 'bo', 'cia']);
    assert.equal(bkSetMode(g, BK_LAG), '');
    assert.equal(bkSwitch(g, 3), '');           // cia to bo's team: 1 against 2
    assert.deepEqual(g.players.map((p) => p.side), [0, 1, 1]);
    assert.notEqual(bkSwitch(g, 1), '');        // no room for a third
    bkShot(g, 2, true);
    assert.notEqual(bkSwitch(g, 2), '');        // begun
});

test('1 mot 1 against the computer, and leaving', () => {
    const g = bkNew([1], ['ann']);
    g.players.push({ id: BK_BOT, name: 'Datorn', side: 1, away: false, pts: 0, shots: 0, made: 0, station: 0, letters: 0, out: false });
    assert.equal(bkSetMode(g, BK_LAG), '');
    bkShot(g, 2, true);
    assert.equal(bkTurn(g), BK_BOT);
    bkRemove(g, 1, 'ann');
    assert.ok(g.over);
});

test('a team with nobody left loses; before the first shot the others play on', () => {
    const g = bkNew([1, 2, 3, 4], ['ann', 'bo', 'cia', 'dan']);
    bkShot(g, 2, true);
    bkRemove(g, 2, 'bo');
    assert.ok(!g.over);
    bkRemove(g, 4, 'dan');
    assert.ok(g.over);
    assert.equal(g.winner, 0);
    const h = bkNew([1, 2], ['ann', 'bo']);
    bkRemove(h, 2, 'bo');
    assert.ok(!h.over);
    assert.equal(h.mode, BK_POANG);
    assert.equal(bkTurn(h), 1);
});

test('the one whose turn it was leaving passes the turn on; someone joining before the start sits down', () => {
    const g = bkNew([1, 2, 3], ['ann', 'bo', 'cia']);
    bkShot(g, 2, false);
    assert.equal(bkTurn(g), 2);
    bkRemove(g, 2, 'bo');
    assert.equal(bkTurn(g), 3);
    const h = bkNew([1], ['ann']);
    bkJoin(h, 2, 'bo');
    assert.equal(h.players.length, 2);
    assert.equal(h.players[1]!.side, 1);
});

test('the computer shoots from near places when weak, makes most when strong', () => {
    let made1 = 0, made4 = 0;
    for (let seed = 0; seed < 60; seed++) {
        const s1 = bkBotSpot(1, -1, seed), s4 = bkBotSpot(4, -1, seed);
        assert.ok(s1 < 5);
        if (bkShoot(bkBotCue(1, s1, seed, bkIdealPower(s1))).made > 0) made1++;
        if (bkShoot(bkBotCue(4, s4, seed, bkIdealPower(s4))).made > 0) made4++;
    }
    assert.ok(made4 > made1, `${made1} ${made4}`);
    assert.ok(made1 >= 10 && made4 >= 30, `${made1} ${made4}`);
    assert.equal(bkBotSpot(2, 3, 9), 3);
});
