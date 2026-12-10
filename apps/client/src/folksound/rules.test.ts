import { test } from 'vitest';
import assert from 'node:assert/strict';
import { bump, carRadio, Cooldown, greetingAt, greetingFor, inFront, murmur, ringFor, schoolOut, voiceOf, weatherTalk, type Air } from './rules.ts';

const fair: Air = { airTemperature: 12, rain: 0, snowfall: 0, snowCover: 0, wind: 3, fog: 0, cloudCover: 0.5, sunElevation: 20 };

test('greetings follow the hour', () => {
    assert.equal(greetingAt(7), 'hej.morgon');
    assert.equal(greetingAt(12), 'hej.dag');
    assert.equal(greetingAt(19), 'hej.kvall');
    assert.equal(greetingAt(2), 'hej.natt');
    assert.equal(greetingAt(23.5), 'hej.natt');
    // at night nobody talks about the weather
    assert.match(greetingFor(1, 'vader.regn', 0.1), /^hej/);
    assert.equal(greetingFor(12, 'vader.regn', 0.1), 'vader.regn');
    assert.equal(greetingFor(12, null, 0.1), 'hej.dag');
    assert.equal(greetingFor(12, null, 0.35), 'spelare');
});

test('the weather people talk about', () => {
    assert.equal(weatherTalk(fair), null);
    assert.equal(weatherTalk({ ...fair, rain: 0.5 }), 'vader.regn');
    assert.equal(weatherTalk({ ...fair, airTemperature: -1, snowCover: 0.8 }), 'vader.sno');
    assert.equal(weatherTalk({ ...fair, airTemperature: -8 }), 'vader.kallt');
    assert.equal(weatherTalk({ ...fair, airTemperature: 25, cloudCover: 0.1 }), 'vader.varmt');
    assert.equal(weatherTalk({ ...fair, cloudCover: 0.1 }), 'vader.sol');
    assert.equal(weatherTalk({ ...fair, cloudCover: 0.1, sunElevation: -10 }), null);
    assert.equal(weatherTalk({ ...fair, airTemperature: 1.4, fog: 0.9 }), 'vader.dimma');
    assert.equal(weatherTalk({ ...fair, wind: 14 }), 'vader.blasigt');
    assert.equal(weatherTalk({ ...fair, cloudCover: 0.9 }), 'vader.gratt');
});

test('in front of somebody', () => {
    assert.ok(inFront(0, 0, 0, -1, 0, -3));
    assert.ok(!inFront(0, 0, 0, -1, 0, 3));
    assert.ok(!inFront(0, 0, 0, -1, 3, -0.5));
});

test('bumps: soft, hard, or none', () => {
    assert.equal(bump(0.6, 1.4), 'krock');
    assert.equal(bump(0.6, 6), 'krock.hard');
    assert.equal(bump(0.6, 0.1), null);
    assert.equal(bump(2, 6), null);
});

test('a bicycle rings for a player ahead of it going the same way', () => {
    // cyclist at the origin heading north (-z), player 5 m ahead
    assert.ok(ringFor(0, 0, 0, -1, 5, 0.5, -5, 0, -1));
    assert.ok(!ringFor(0, 0, 0, -1, 5, 3, -5, 0, -1), 'off to the side');
    assert.ok(!ringFor(0, 0, 0, -1, 5, 0, 5, 0, -1), 'behind the cyclist');
    assert.ok(!ringFor(0, 0, 0, -1, 5, 0, -5, 0, 1), 'coming towards it: sees it');
    assert.ok(!ringFor(0, 0, 0, -1, 1, 0, -5, 0, -1), 'too slow');
});

test('school yards are full at the breaks on weekdays', () => {
    assert.ok(schoolOut('school', 1, 9 * 60 + 40));
    assert.ok(!schoolOut('school', 1, 10 * 60 + 30));
    assert.ok(!schoolOut('school', 5, 9 * 60 + 40));
    assert.ok(schoolOut('preschool', 0, 10 * 60));
});

test('murmur grows with the crowd', () => {
    assert.equal(murmur(2), 0);
    assert.ok(murmur(8) > 0 && murmur(8) < 1);
    assert.equal(murmur(40), 1);
});

test('voices: the same person always, spread over all of them', () => {
    assert.deepEqual(voiceOf(42, 20), voiceOf(42, 20));
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) { const v = voiceOf(i, 20); seen.add(v.voice); assert.ok(v.rate >= 0.95 && v.rate <= 1.05); }
    assert.equal(seen.size, 20);
});

test('about one car in five has its radio on', () => {
    let on = 0;
    for (let i = 0; i < 1000; i++) if (carRadio(i, 5) !== null) on++;
    assert.ok(on > 140 && on < 260, String(on));
    assert.equal(carRadio(1, 0), null);
});

test('cooldowns', () => {
    const c = new Cooldown();
    assert.ok(c.take('a', 0, 1000));
    assert.ok(!c.take('a', 500, 1000));
    assert.ok(c.free('b', 500, 1000));
    assert.ok(c.take('a', 1000, 1000));
});
