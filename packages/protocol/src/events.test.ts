import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseIcs, parseIcsTime, parseDuration, upcoming, clean, cap, safeUrl, unfold, fromSwedish, toSwedish, AHEAD_MS, type TownEvent } from './events.ts';
import { sampleEvents, SAMPLE_DAYS } from './eventSample.ts';

// The fixture: an event exactly as Älmhults kommun's calendar (Cruncho Events) writes it, and
// made-up ones for the rest of the format (folding, local times, durations, categories, alarms,
// cancelled events, bad links). server/tests/events.test.velt reads the same file.
const ICS = readFileSync(join(import.meta.dirname, 'events.fixture.ics'), 'utf8');
const Z = (s: string) => Date.parse(s);

test('the town calendar\'s own format: venue, address, link out of the description', () => {
    const e = parseIcs(ICS)[0];
    assert.equal(e.title, 'Love Actually');
    assert.equal(e.start, Z('2026-12-09T18:00:00Z'));
    assert.equal(e.end, Z('2026-12-09T20:15:00Z'));
    assert.equal(e.allDay, false);
    assert.equal(e.place, 'Folkets Hus');
    assert.equal(e.address, 'Skolgatan 18, 343 31 Älmhult');
    assert.equal(e.url, 'https://www.almhult.se/upplevgora/evenemang/visaevenemang.4144.html?sv.target=12.18df5c9518529a085143c844&sv.12.18df5c9518529a085143c844.route=/event&id=6aec003b69a907380d9b0ab8');
    assert.equal(e.description, '');
    assert.equal(e.id, `4c26ce24-0318-42d6-bacc-d1f8de5154e3@${e.start}`);
});

test('every event of the fixture: local times, durations, all-day, categories; cancelled and untitled left out', () => {
    const all = parseIcs(ICS);
    assert.deepEqual(all.map((e) => e.title), ['Love Actually', 'Stand up, med gäster', 'Midsommarfest', 'Loppis']);
    const s = all[1];
    assert.equal(s.start, Z('2026-12-10T18:30:00Z'));           // 19:30 in Sweden (CET)
    assert.equal(s.end, s.start + 90 * 60000);
    assert.equal(s.place, 'Folkets Hus');
    assert.equal(s.address, 'Skolgatan 18');
    assert.deepEqual(s.categories, ['Humor och standup', 'Scen, teater']);
    assert.equal(s.description, 'Första raden.\n\nAndra stycket med mellanrum.');
    assert.equal(s.url, 'https://example.org/standup');
    const m = all[2];
    assert.equal(m.allDay, true);
    assert.equal(m.start, Z('2027-06-11T22:00:00Z'));            // midnight in Sweden (CEST)
    assert.equal(m.end, m.start + 86400000);
    const l = all[3];
    assert.equal(l.start, Z('2026-12-12T08:00:00Z'));            // floating time: Swedish
    assert.equal(l.url, '');                                     // javascript: and http: are not links we show
    assert.equal(l.description, 'Mer på http://example.org (ingen https)');
});

test('upcoming: not over, within the horizon, sorted, each once', () => {
    const all = parseIcs(ICS);
    const at7 = upcoming(all, Z('2026-12-09T19:00:00Z'));
    assert.deepEqual(at7.map((e) => e.title), ['Love Actually', 'Stand up, med gäster', 'Loppis']);   // midsummer is too far ahead
    assert.deepEqual(upcoming(all, Z('2026-12-09T20:30:00Z')).map((e) => e.title), ['Stand up, med gäster', 'Loppis']);
    assert.equal(upcoming([...all, ...all], Z('2026-12-09T19:00:00Z')).length, 3);
    assert.equal(upcoming(all, Z('2027-06-11T23:00:00Z')).map((e) => e.title).join(), 'Midsommarfest');
    // no end: on for two hours after the start
    const noEnd: TownEvent = { ...all[3], end: all[3].start };
    assert.equal(upcoming([noEnd], noEnd.start + 3600000).length, 1);
    assert.equal(upcoming([noEnd], noEnd.start + 3 * 3600000).length, 0);
});

test('times, durations and text', () => {
    assert.deepEqual(parseIcsTime('20261209T180000Z'), { ms: Z('2026-12-09T18:00:00Z'), allDay: false });
    assert.deepEqual(parseIcsTime('20270701T120000'), { ms: Z('2027-07-01T10:00:00Z'), allDay: false });
    assert.equal(parseIcsTime('2026-12-09'), null);
    assert.equal(parseIcsTime('20261309T180000Z'), null);
    assert.equal(parseIcsTime('20261209T1800'), null);
    assert.equal(parseDuration('PT2H15M'), 135 * 60000);
    assert.equal(parseDuration('P1W'), 7 * 86400000);
    assert.equal(parseDuration('P1DT30S'), 86400000 + 30000);
    assert.equal(parseDuration('PT'), 0);
    assert.equal(parseDuration('P1X'), -1);
    assert.equal(parseDuration('2H'), -1);
    assert.deepEqual(unfold('A:1\r\n 2\r\n\t3\r\nB:x'), ['A:123', 'B:x']);
    assert.equal(clean(' a\u0000b \t c\n\n\n\nd ', true), 'a b c\n\nd');
    assert.equal(clean('a\nb', false), 'a b');
    assert.equal(cap('ett två tre fyra', 10), 'ett två…');
    assert.equal(cap('kort', 10), 'kort');
    assert.equal(safeUrl('https://a.se/x y'), '');
    assert.equal(safeUrl(' https://a.se/x '), 'https://a.se/x');
    // Swedish wall clock round trip, both sides of the summer-time change
    for (const t of [Z('2027-03-28T00:30:00Z'), Z('2027-03-28T01:30:00Z'), Z('2027-10-31T02:30:00Z')]) assert.equal(fromSwedish(toSwedish(t)), t);
});

test('a hostile feed: huge fields are capped, nothing throws', () => {
    const long = 'x'.repeat(5000);
    const evil = `BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261209T180000Z\nSUMMARY:${long}\nLOCATION:${long}\nDESCRIPTION:${long}\nCATEGORIES:a,b,c,d,e,f\nEND:VEVENT\nBEGIN:VEVENT\nSUMMARY:no end\nEND:VCALENDAR`;
    const [e] = parseIcs(evil);
    assert.ok(e.title.length <= 120 && e.place.length <= 80 && e.description.length <= 900);
    assert.equal(e.categories.length, 4);
    assert.deepEqual(parseIcs('not a calendar'), []);
    assert.deepEqual(parseIcs(''), []);
});

test('the sample: four weeks ahead, upcoming only, the same everywhere, December has its own', () => {
    const now = Z('2026-12-09T12:00:00Z');                      // a Wednesday
    const a = sampleEvents(now), b = sampleEvents(now);
    assert.deepEqual(a, b);
    assert.ok(a.length >= 25, `${a.length} events`);
    assert.ok(a.every((e) => e.end >= now && e.start < now + SAMPLE_DAYS * 86400000 && e.start < e.end));
    assert.ok(a.every((e, i) => i === 0 || a[i - 1].start <= e.start));
    assert.ok(a.some((e) => e.title === 'Julmarknad på Stortorget') && !a.some((e) => e.title === 'Torgdag på Stortorget' && e.start < Z('2026-12-24T00:00:00Z')));
    // Wednesday's film at 19:00 Swedish time
    const film = a.find((e) => e.title === 'Filmkväll på Folkets Hus')!;
    assert.equal(film.start, Z('2026-12-09T18:00:00Z'));
    const june = sampleEvents(Z('2027-06-02T08:00:00Z'));
    assert.ok(june.some((e) => e.title === 'Torgdag på Stortorget') && !june.some((e) => e.title.startsWith('Jul')));
    assert.ok(AHEAD_MS > SAMPLE_DAYS * 86400000);
});
