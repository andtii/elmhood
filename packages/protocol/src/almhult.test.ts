import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseList, parseWhen, toEvents, robotsAllows, decodeEntities, itemIdOf, ALMHULT_LIST, ALMHULT_SITE, USER_AGENT } from './almhult.ts';
import { upcoming } from './events.ts';

// The fixture: the first 12 events of www.almhult.se/upplevgora/evenemang.118.html as the page
// wrote them on 9 December 2026, and two made-up ones (a year, entities, no picture; a link off
// the site and no date). server/tests/events.test.velt reads the same files.
const HTML = readFileSync(join(import.meta.dirname, 'almhult.fixture.html'), 'utf8');
const ROBOTS = readFileSync(join(import.meta.dirname, 'almhult.robots.txt'), 'utf8');
const Z = (s: string) => Date.parse(s);
const NOW = Z('2026-12-09T12:00:00Z');

test('the list page: every event with its link, picture, date, time, place and categories', () => {
    const items = parseList(HTML);
    assert.equal(items.length, 13); // 12 real ones and the new year's concert; "Utan datum" links off the site
    const la = items.find((i) => i.title === 'Love Actually')!;
    assert.equal(la.id, '6aec003b69a907380d9b0ab8');
    assert.ok(la.link.startsWith(`${ALMHULT_SITE}/upplevgora/evenemang/visaevenemang.4144.html?`));
    assert.ok(la.link.endsWith('&id=6aec003b69a907380d9b0ab8'), 'entities in the link decoded');
    assert.ok(la.image.startsWith('/appresource/') && la.image.includes('/image?token='));
    assert.equal(la.date, 'onsdag 9 dec');
    assert.equal(la.time, '19.00');
    assert.equal(la.place, 'Folkets Hus');
    assert.ok(la.categories.length > 0);
    const adv = items.find((i) => i.title === 'Adventskalender 2026')!;
    assert.deepEqual(adv.categories, ['Jul och högtider', 'Övriga evenemang']);
    assert.equal(adv.place, 'Älmhults handelsplats | INGKA Centres');
    const gala = items.find((i) => i.id === 'a'.repeat(24))!;
    assert.equal(gala.title, 'Nyårskonsert – <Gala>');
    assert.equal(gala.image, '');
    assert.ok(!items.some((i) => i.title === 'Utan datum'));
});

test('dates: the next time that day comes, "00.00" as a whole day, Swedish time', () => {
    assert.deepEqual(parseWhen('onsdag 9 dec', '19.00', NOW), { ms: Z('2026-12-09T18:00:00Z'), allDay: false });
    assert.deepEqual(parseWhen('onsdag 9 dec', '00.00', NOW), { ms: Z('2026-12-08T23:00:00Z'), allDay: true });
    assert.deepEqual(parseWhen('fredag 1 jan 2027', '18:30', NOW), { ms: Z('2027-01-01T17:30:00Z'), allDay: false });
    // summer time
    assert.deepEqual(parseWhen('lördag 19 jun 2027', '14.00', NOW), { ms: Z('2027-06-19T12:00:00Z'), allDay: false });
    // no year: in late December, January is next year; yesterday is still this year
    const dec30 = Z('2026-12-30T10:00:00Z');
    assert.equal(parseWhen('lördag 2 jan', '10.00', dec30)!.ms, Z('2027-01-02T09:00:00Z'));
    assert.equal(parseWhen('tisdag 29 dec', '10.00', dec30)!.ms, Z('2026-12-29T09:00:00Z'));
    assert.equal(parseWhen('', '19.00', NOW), null);
    assert.equal(parseWhen('snart', '', NOW), null);
    assert.equal(parseWhen('9 dec', 'heldag', NOW)!.allDay, true);
});

test('events: one per listed day, ids that stay put, links to the event\'s page, no pictures yet', () => {
    const events = toEvents(parseList(HTML), NOW);
    assert.equal(events.length, 13);
    const la = events.find((e) => e.title === 'Love Actually')!;
    assert.equal(la.id, `6aec003b69a907380d9b0ab8@${Z('2026-12-09T18:00:00Z')}`);
    assert.equal(itemIdOf(la.id), '6aec003b69a907380d9b0ab8');
    assert.equal(la.end, la.start);
    assert.equal(la.description, '');
    assert.equal(la.image, '');
    assert.ok(la.url.startsWith('https://www.almhult.se/'));
    // the advent calendar is listed every day: four events with four ids
    const adv = events.filter((e) => e.title === 'Adventskalender 2026');
    assert.equal(new Set(adv.map((e) => e.id)).size, 4);
    assert.ok(adv.every((e) => e.allDay && e.end - e.start === 86400000));
    // the same page read again gives the same events
    assert.deepEqual(toEvents(parseList(HTML), NOW + 3600000), events);
    assert.equal(upcoming(events, NOW).length, 13);
    assert.equal(upcoming(events, Z('2026-12-10T08:00:00Z')).length, 10, 'the 9th\'s events are over the next morning');
});

test('entities and text', () => {
    assert.equal(decodeEntities('a &amp; b &#8211; &lt;c&gt; &quot;d&quot; &#x27;e&#39; &nbsp;f &bogus; &'), 'a & b – <c> "d" \'e\'  f &bogus; &');
    assert.equal(decodeEntities('&#0; &#xD800; &#99999999;'), '&#0; &#xD800; &#99999999;');
    assert.deepEqual(parseList('<ul><li class="lp-cruncho-item x"><h2 class="lp-cruncho-item__title"><a href="/upplevgora/evenemang/x.html?id=0123456789abcdef01234567">  </a></h2></li></ul>'), []);
    assert.deepEqual(parseList(''), []);
    assert.deepEqual(parseList('<li class="lp-cruncho-item '), []);
});

test('robots.txt: the list page and the pictures are allowed, the event pages are not', () => {
    assert.equal(robotsAllows(ROBOTS, ALMHULT_LIST), true);
    assert.equal(robotsAllows(ROBOTS, parseList(HTML)[0].image), true);
    assert.equal(robotsAllows(ROBOTS, parseList(HTML)[0].link.slice(ALMHULT_SITE.length)), false);
    assert.equal(robotsAllows(ROBOTS, '/upplevgora/evenemang.118.html?date=2026-12-10'), false);
    assert.equal(robotsAllows(ROBOTS, '/91.4711.html'), false);
    // the rules themselves
    const r = 'User-agent: other\nDisallow: /\n\nUser-agent: *\nDisallow: /a\nAllow: /a/b\nDisallow: /*.pdf$\n';
    assert.equal(robotsAllows(r, '/x'), true);
    assert.equal(robotsAllows(r, '/a/c'), false);
    assert.equal(robotsAllows(r, '/a/b/c'), true);
    assert.equal(robotsAllows(r, '/d/e.pdf'), false);
    assert.equal(robotsAllows(r, '/d/e.pdf?x'), true);
    assert.equal(robotsAllows('User-agent: *\nDisallow: /\n', '/upplevgora/evenemang.118.html?page=4'), false);
    // a group of our own replaces the * group
    assert.equal(robotsAllows('User-agent: *\nDisallow: /\n\nUser-agent: ElmhoodBot\nAllow: /\n', '/x'), true);
    assert.equal(robotsAllows('User-agent: *\nAllow: /\n\nUser-agent: ElmhoodBot\nDisallow: /x\n', '/x'), false);
    assert.equal(robotsAllows('', '/x'), true);
});

test('we say who we are', () => {
    assert.ok(USER_AGENT.startsWith('ElmhoodBot/'));
    assert.ok(USER_AGENT.includes('https://elmhood.com'));
    // a header value: ASCII only (fetch in a browser or a Worker rejects or re-encodes the rest)
    assert.match(USER_AGENT, /^[\x20-\x7e]+$/);
});
