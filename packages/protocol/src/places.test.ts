import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursFor, hoursText, isOpen, openState, parseHours, placeWord, townTime, type TownTime } from './places.ts';

const at = (day: string, h: number, m = 0): TownTime => ({ day: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].indexOf(day), min: h * 60 + m });
const open = (hours: string, day: string, h: number, m = 0) => isOpen({ hours }, at(day, h, m));

test('a shop: weekdays, a short Saturday, closed Sunday', () => {
    const h = 'Mo-Fr 10:00-18:00; Sa 10:00-14:00';
    assert.equal(open(h, 'Mo', 9, 59), false);
    assert.equal(open(h, 'Mo', 10), true);
    assert.equal(open(h, 'Fr', 17, 59), true);
    assert.equal(open(h, 'Fr', 18), false);
    assert.equal(open(h, 'Sa', 13), true);
    assert.equal(open(h, 'Sa', 15), false);
    assert.equal(open(h, 'Su', 12), false);
});

test('a later rule replaces an earlier one (the library)', () => {
    const h = 'Mo-Th 10:00-19:00; Fr-Sa 10:00-18:00; Sa 10:00-14:00';
    assert.equal(open(h, 'Fr', 17), true);
    assert.equal(open(h, 'Sa', 13), true);
    assert.equal(open(h, 'Sa', 17), false);
});

test('lists of days and times, with and without spaces', () => {
    const lunch = 'Mo-Th 07:00-12:00, 13:00-17:00; Fr 08:00-12:00, 13:00-16:00';
    assert.deepEqual([open(lunch, 'We', 11), open(lunch, 'We', 12, 30), open(lunch, 'We', 16), open(lunch, 'Fr', 16)], [true, false, true, false]);
    const days = 'Mo-Tu, Th-Fr 10:00-18:00; Sa-Su 10:00-14:00';
    assert.deepEqual([open(days, 'Tu', 12), open(days, 'We', 12), open(days, 'Th', 12), open(days, 'Su', 12)], [true, false, true, true]);
    assert.equal(open('Sa,Su 10:00-16:00', 'Su', 11), true);
    assert.equal(open('Mo-Fr 10:00-18:00, Sa 10:00-14:00', 'Sa', 11), true);   // a comma before a day: a rule of its own
});

test('no days: every day; 24/7; off; holidays are ignored', () => {
    assert.equal(open('09:00-20:00', 'Su', 10), true);
    assert.equal(open('24/7', 'We', 3), true);
    assert.equal(open('off', 'We', 12), false);
    assert.equal(open('Mo-Fr 10:00-18:00; PH off', 'Mo', 12), true);
    assert.equal(open('Mo-Su 10:00-18:00; We off', 'We', 12), false);
    assert.equal(open('Fr-Mo 10:00-12:00', 'Su', 11), true);      // past the end of the week
    assert.equal(open('Fr-Mo 10:00-12:00', 'We', 11), false);
});

test('past midnight', () => {
    const h = 'Fr-Sa 16:00-02:00';
    assert.deepEqual([open(h, 'Sa', 1), open(h, 'Su', 1, 59), open(h, 'Su', 2), open(h, 'Fr', 1)], [true, true, false, false]);
    assert.equal(open('Su 20:00-03:00', 'Mo', 2), true);          // Sunday night into Monday
    assert.equal(open('Tu-Th 16:00-22:00; Fr-Sa 16:00-00:00', 'Fr', 23, 59), true);
    assert.deepEqual(openState({ hours: h }, at('Fr', 23)), { open: true, left: 180, at: at('Sa', 2) });
});

test('hours it cannot read are said to be so', () => {
    assert.equal(parseHours('by appointment'), null);
    assert.equal(parseHours('sunrise-sunset'), null);
    assert.equal(parseHours('Mo-Xx 10:00-12:00'), null);
    assert.equal(parseHours(''), null);
    assert.deepEqual(hoursFor('shop', 'massage', '"by appointment"'), { hours: 'off' });
    assert.deepEqual(hoursFor('shop', 'clothes', 'sunrise-sunset'), { hours: 'Mo-Fr 10:00-18:00; Sa 10:00-14:00', guessed: true });
    assert.deepEqual(hoursFor('shop', 'clothes', 'Sa 10:00-14:00'), { hours: 'Sa 10:00-14:00' });
    assert.equal(hoursFor('culture', 'cinema').guessed, true);
});

test('in words', () => {
    const p = { hours: 'Mo-Fr 10:00-18:30; Sa 10:00-14:00' };
    assert.equal(hoursText(p, at('Mo', 12)), 'Öppet till 18.30');
    assert.equal(hoursText(p, at('Mo', 8)), 'Stängt, öppnar 10');
    assert.equal(hoursText(p, at('Mo', 20)), 'Stängt, öppnar i morgon 10');
    assert.equal(hoursText(p, at('Sa', 15)), 'Stängt, öppnar måndag 10');
    assert.equal(hoursText({ hours: 'Mo 10:00-12:00' }, at('Mo', 13)), 'Stängt, öppnar måndag 10');
    assert.equal(hoursText({ hours: '24/7' }, at('Su', 3)), 'Öppet dygnet runt');
    assert.equal(hoursText({ hours: '04:00-00:00' }, at('Su', 5)), 'Öppet till midnatt');
    assert.equal(hoursText({ hours: 'off' }, at('Su', 5)), 'Efter överenskommelse');
    assert.equal(placeWord({ kind: 'hair', type: 'hairdresser' }), 'Frisör');
    assert.equal(placeWord({ kind: 'shop', type: 'something_new' }), 'Butik');
});

test('the Swedish week from server time, winter and summer', () => {
    assert.deepEqual(townTime(Date.UTC(2026, 11, 9, 11, 30)), at('We', 12, 30));
    assert.deepEqual(townTime(Date.UTC(2026, 6, 5, 22, 15)), at('Mo', 0, 15));
    assert.deepEqual(townTime(Date.UTC(2026, 11, 13, 23, 0)), at('Mo', 0));
});
