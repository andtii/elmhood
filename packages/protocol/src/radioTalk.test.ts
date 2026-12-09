import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    numberWords, clockWords, timePhrase, tempPhrase, skyPhrase, windPhrase, greetPhrase, specialDay, easter,
    daylight, weatherAt, report, allTalkPhrases,
} from './radioTalk.ts';
import { fromSwedish } from './events.ts';

/** Swedish local wall-clock time as the "local" value the functions take. */
const L = (s: string) => Date.parse(s + 'Z');

test('numbers in Swedish words', () => {
    assert.equal(numberWords(0), 'noll');
    assert.equal(numberWords(13), 'tretton');
    assert.equal(numberWords(20), 'tjugo');
    assert.equal(numberWords(21), 'tjugoett');
    assert.equal(numberWords(35), 'trettiofem');
    assert.throws(() => numberWords(100));
});

test('the clock as a Swede says it, to the nearest five minutes', () => {
    assert.equal(clockWords(8, 0), 'åtta');
    assert.equal(clockWords(8, 15), 'kvart över åtta');
    assert.equal(clockWords(8, 25), 'fem i halv nio');
    assert.equal(clockWords(8, 30), 'halv nio');
    assert.equal(clockWords(8, 35), 'fem över halv nio');
    assert.equal(clockWords(8, 45), 'kvart i nio');
    assert.equal(clockWords(8, 58), 'nio');             // rounds up into the next hour
    assert.equal(clockWords(12, 30), 'halv ett');
    assert.equal(clockWords(23, 58), 'tolv');           // midnight
    assert.equal(clockWords(0, 10), 'tio över tolv');
    assert.equal(clockWords(13, 0), 'ett');
});

test('time clips are 12-hour, one per five minutes', () => {
    assert.deepEqual(timePhrase(20, 14), { key: 'time.08.15', text: 'Klockan är kvart över åtta.' });
    assert.equal(timePhrase(8, 16).key, 'time.08.15');
    assert.equal(timePhrase(23, 59).key, 'time.00.00');
    assert.equal(timePhrase(11, 58).key, 'time.00.00');
});

test('temperatures: plus, minus, noll, en grad, clamped', () => {
    assert.deepEqual(tempPhrase(-3.2), { key: 'temp.m03', text: 'Just nu är det minus tre grader i Älmhult.' });
    assert.deepEqual(tempPhrase(1.1), { key: 'temp.p01', text: 'Just nu är det plus en grad i Älmhult.' });
    assert.equal(tempPhrase(21).text, 'Just nu är det plus tjugoen grader i Älmhult.');
    assert.equal(tempPhrase(-0.4).key, 'temp.0');       // no "minus noll"
    assert.equal(tempPhrase(0.4).key, 'temp.0');
    assert.equal(tempPhrase(-41).key, 'temp.m30');
    assert.equal(tempPhrase(38).key, 'temp.p35');
});

test('sky: every SMHI symbol has a clip, clear skies have a night one', () => {
    for (let s = 1; s <= 27; s++) assert.ok(skyPhrase(s), `symbol ${s}`);
    assert.equal(skyPhrase(7)!.key, 'sky.fog');
    assert.equal(skyPhrase(1, false)!.key, 'sky.clear.night');
    assert.equal(skyPhrase(6, false)!.key, 'sky.overcast');
    assert.equal(skyPhrase(0), null);
    assert.equal(skyPhrase(99), null);
});

test('wind only when it is worth saying', () => {
    assert.equal(windPhrase(5), null);
    assert.equal(windPhrase(9)!.key, 'wind.fresh');
    assert.equal(windPhrase(15)!.key, 'wind.hard');
    assert.equal(windPhrase(30)!.key, 'wind.storm');
});

test('daylight in Älmhult', () => {
    assert.equal(daylight(L('2026-12-09T12:00:00')), true);
    assert.equal(daylight(L('2026-12-09T16:00:00')), false);
    assert.equal(daylight(L('2026-06-20T22:00:00')), false);
    assert.equal(daylight(L('2026-06-20T21:00:00')), true);
});

test('Easter and the special days', () => {
    assert.deepEqual(easter(2026), [4, 5]);
    assert.deepEqual(easter(2027), [3, 28]);
    assert.deepEqual(easter(2025), [4, 20]);
    assert.equal(specialDay(L('2026-04-03T12:00:00')), 'langfredagen');
    assert.equal(specialDay(L('2026-02-17T12:00:00')), 'fettisdagen');
    assert.equal(specialDay(L('2026-06-19T12:00:00')), 'midsommarafton');
    assert.equal(specialDay(L('2027-06-25T12:00:00')), 'midsommarafton');
    assert.equal(specialDay(L('2026-12-13T12:00:00')), 'lucia');
    assert.equal(specialDay(L('2026-11-29T12:00:00')), 'advent1');   // 2026: Christmas Day is a Friday
    assert.equal(specialDay(L('2026-12-20T12:00:00')), 'advent4');
    assert.equal(specialDay(L('2027-11-28T12:00:00')), 'advent1');
    assert.equal(specialDay(L('2027-12-19T12:00:00')), 'advent4');
    assert.equal(specialDay(L('2026-12-09T12:00:00')), null);
});

test('greetings: part of day and weekday; the night names the coming day', () => {
    assert.equal(greetPhrase(L('2026-12-11T07:00:00')).key, 'greet.morning.fri');
    assert.equal(greetPhrase(L('2026-12-11T07:00:00')).text, 'God morgon Älmhult, och trevlig fredag!');
    assert.equal(greetPhrase(L('2026-12-09T20:00:00')).key, 'greet.evening.wed');
    assert.equal(greetPhrase(L('2026-12-11T23:30:00')).key, 'greet.night.sat');
    assert.equal(greetPhrase(L('2026-12-12T02:00:00')).key, 'greet.night.sat');
    assert.equal(greetPhrase(L('2026-12-12T02:00:00')).text, 'Du lyssnar sent, natten mot lördag.');
    assert.equal(greetPhrase(L('2026-12-24T09:00:00')).key, 'day.julafton');
});

const SMHI = {
    timeSeries: [
        { time: '2026-12-09T21:00:00Z', data: { air_temperature: 1.4, symbol_code: 6, wind_speed: 2 } },
        { time: '2026-12-09T22:00:00Z', data: { air_temperature: 1.1, symbol_code: 7, wind_speed: 2 } },
        { time: '2026-12-09T23:00:00Z', data: { air_temperature: -0.6, symbol_code: 25, wind_speed: 9 } },
    ],
};

test('weather: the forecast hour that covers the moment', () => {
    assert.deepEqual(weatherAt(SMHI, Date.parse('2026-12-09T22:40:00Z')), { temp: 1.1, symbol: 7, wind: 2 });
    assert.equal(weatherAt(SMHI, Date.parse('2026-12-10T05:00:00Z'))!.symbol, 25);
    assert.equal(weatherAt(SMHI, Date.parse('2026-12-09T18:00:00Z'))!.symbol, 6);    // before the first hour: the first
    assert.equal(weatherAt({}, 0), null);
    assert.equal(weatherAt({ timeSeries: [{ time: 'x', data: {} }] }, 0), null);
});

test('a whole report: greeting, time, temperature, sky, wind', () => {
    const at = fromSwedish(L('2026-12-10T00:20:00'));       // the night to Thursday, 00:20 in Älmhult
    const keys = report(at, weatherAt(SMHI, at)).map((p) => p.key);
    assert.deepEqual(keys, ['greet.night.thu', 'time.00.20', 'temp.m01', 'sky.lightsnow', 'wind.fresh']);
    assert.deepEqual(report(at, null).map((p) => p.key), ['greet.night.thu', 'time.00.20']);
});

test('every clip a report can ask for is in allTalkPhrases, once', () => {
    const all = allTalkPhrases(), keys = new Set(all.map((p) => p.key));
    assert.equal(keys.size, all.length, 'no duplicate keys');
    for (let h = 0; h < 24 * 7; h++) {
        for (const sym of [1, 7, 26]) {
            const at = Date.parse('2026-12-07T00:00:00Z') + h * 3_600_000 + 17 * 60_000;
            for (const p of report(at, { temp: (h % 60) - 25, symbol: sym, wind: h % 30 })) assert.ok(keys.has(p.key), p.key);
        }
    }
    for (let d = 0; d < 366; d++) {
        const p = greetPhrase(Date.parse('2027-01-01T12:00:00Z') + d * 86_400_000);
        assert.ok(keys.has(p.key), p.key);
    }
});
