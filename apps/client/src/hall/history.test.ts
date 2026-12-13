import { test } from 'vitest';
import assert from 'node:assert/strict';
import type { News, NewsKind } from '@elmhood/protocol';
import { browse, cardRect, fold, kioskInReach, KINDS, KIND_ORDER, matches, paneGrid, periodOf, sections, wallCardAt, wallColumns, wallStart, WALL } from './history.ts';
import { NEWS_KINDS } from '@elmhood/protocol';

const n = (id: string, date: string, kind?: NewsKind, title = id, text = 'Något nytt.'): News =>
    ({ id, title, text, date, picture: true, ...(kind ? { kind } : {}) });
const LIST = [
    n('bussar', '2026-12-09', 'vehicle', 'Bussarna kör', 'Länstrafikens bussar med riktiga tider.'),
    n('radio', '2026-12-09', 'sound', 'Radio i stan', 'Fem stationer med DJ:er.'),
    n('diskgolf', '2026-12-11', 'game', 'Discgolf på riktigt', 'Spela nio hål i skogen.'),
    n('rådjur', '2026-12-08', 'life', 'Rådjur', 'Rådjur betar i Älmhult.'),
    n('karta', '2026-12-09', undefined, 'Kartan', 'Hela stan uppifrån.'),
];

test('every kind has a name and a colour, in the order of the chips', () => {
    assert.deepEqual([...KIND_ORDER].sort(), [...NEWS_KINDS].sort());
    for (const k of KIND_ORDER) assert.ok(KINDS[k].label && /^#[0-9A-F]{6}$/i.test(KINDS[k].colour), k);
});

test('sections by day, newest first, each newest first and by name within a day', () => {
    const s = sections(LIST);
    assert.deepEqual(s.map((x) => x.label), ['11 december', '9 december', '8 december']);
    assert.deepEqual(s.map((x) => x.short), ['11 dec', '9 dec', '8 dec']);
    assert.deepEqual(s[1]!.items.map((x) => x.id), ['bussar', 'karta', 'radio']);
    assert.equal(s.reduce((t, x) => t + x.items.length, 0), LIST.length);
});

test('by month once the history spans more than a month', () => {
    assert.equal(periodOf(LIST), 'day');
    const long = [...LIST, n('old', '2026-10-02', 'place')];
    assert.equal(periodOf(long), 'month');
    assert.deepEqual(sections(long).map((x) => [x.key, x.label, x.short, x.items.length]), [['2026-12', 'december 2026', 'dec 2026', 5], ['2026-10', 'oktober 2026', 'okt 2026', 1]]);
    assert.equal(periodOf([]), 'day');
});

test('words are found in titles, texts, kinds and days, without case or accents', () => {
    assert.equal(fold('Café  Kagan!'), 'cafe kagan');
    assert.equal(fold('ÅÄÖ'), 'åäö', 'å, ä and ö stay letters of their own');
    const ids = (q: string) => LIST.filter((x) => matches(x, q)).map((x) => x.id).sort();
    assert.deepEqual(ids('buss'), ['bussar']);
    assert.deepEqual(ids('RADIO dj'), ['radio']);
    assert.deepEqual(ids('golf'), ['diskgolf'], 'inside a word');
    assert.deepEqual(ids('fordon'), ['bussar'], 'the kind');
    assert.deepEqual(ids('att spela'), ['karta'], 'no kind: playing');
    assert.deepEqual(ids('9 december'), ['bussar', 'karta', 'radio']);
    assert.deepEqual(ids('radjur'), [], 'å is not a');
    assert.deepEqual(ids('rådjur'), ['rådjur']);
    assert.deepEqual(ids('  '), LIST.map((x) => x.id).sort());
});

test('browsing: words, then the kind, then one day; counts by kind for the chips', () => {
    const all = browse(LIST, {});
    assert.equal(all.shown.length, 3);
    assert.deepEqual(all.counts, { '': 5, vehicle: 1, sound: 1, game: 1, life: 1, play: 1 });
    const kind = browse(LIST, { kind: 'sound' });
    assert.deepEqual(kind.shown.flatMap((s) => s.items.map((x) => x.id)), ['radio']);
    assert.equal(kind.counts[''], 5, 'the chips count what the words leave, whatever kind is picked');
    const day = browse(LIST, { section: '2026-12-09' });
    assert.deepEqual(day.shown.map((s) => s.key), ['2026-12-09']);
    assert.equal(day.all.length, 3, 'the days to pick from stay');
    const words = browse(LIST, { q: 'stan' });
    assert.deepEqual(words.counts, { '': 2, sound: 1, play: 1 });
    assert.deepEqual(browse(LIST, { q: 'ingenting sådant' }).shown, []);
});

test('the wall reads oldest to newest, a section per column, ends with the newest, and leaves out the oldest when full', () => {
    const g = paneGrid(3, 2);
    assert.deepEqual(g, { cols: 4, rows: 3 });
    const many = [...LIST, ...['a', 'b', 'c', 'd'].map((x) => n(x, '2026-12-11', 'game'))];
    const w = wallColumns(many, [g, g]);
    assert.equal(w.more, 0);
    const used = w.panes.flat().filter((c) => c.items.length);
    assert.deepEqual(used.map((c) => c.head), ['8 december', '9 december', '11 december', '']);
    assert.deepEqual(used.map((c) => c.items.length), [1, 3, 3, 2]);
    assert.deepEqual(w.panes.map((p) => p.length), [4, 4], 'every pane has its columns');
    assert.deepEqual(w.panes[0]!.map((c) => c.items.length), [0, 0, 0, 0], 'the first pane stands empty');
    assert.deepEqual(wallStart(w.panes), { pane: 1, col: 0 });
    assert.equal(w.panes[1]!.at(-1)!.key, '2026-12-11', 'the newest day last');
    // one pane of two columns: the newest day only, its first column named
    const small = wallColumns(many, [{ cols: 2, rows: 3 }]);
    assert.deepEqual(small.panes[0]!.map((c) => [c.head, c.items.length]), [['11 december', 3], ['', 2]]);
    assert.equal(small.more, 4);
    const cut = wallColumns(many, [{ cols: 1, rows: 3 }]);
    assert.deepEqual(cut.panes[0]!.map((c) => [c.head, c.items.length]), [['11 december', 2]], 'a section cut in two still has its name');
    assert.equal(wallColumns(many, []).more, many.length);
    assert.deepEqual(wallStart([[], []]), { pane: -1, col: 0 });
    const part = wallColumns(LIST, [{ cols: 5, rows: 3 }]);
    assert.deepEqual(wallStart(part.panes), { pane: 0, col: 2 });
});

test('a card is found where it is drawn, and not between cards', () => {
    const w = 3, h = 2, cols = wallColumns(LIST, [paneGrid(w, h)]).panes[0]!;
    for (let c = 0; c < cols.length; c++) {
        cols[c]!.items.forEach((item, r) => {
            const b = cardRect(c, r);
            assert.ok(b.x + b.w <= w * 100 - WALL.margin + 1e-9 && b.y + b.h <= h * 100, 'on the pane');
            assert.equal(wallCardAt(cols, w, h, (b.x + b.w / 2) / (w * 100), 1 - (b.y + b.h / 2) / (h * 100)), item);
        });
    }
    assert.equal(wallCardAt(cols, w, h, 0.5, 0.99), null, 'the band at the top');
    const b = cardRect(0, 0);
    assert.equal(wallCardAt(cols, w, h, (b.x + b.w + WALL.gap / 2) / (w * 100), 1 - (b.y + 5) / (h * 100)), null, 'a gap');
});

test('the kiosk is in reach in front of it, near and facing it', () => {
    // a screen at the origin facing +x: stand at x = 1.5 and look along −x (yaw π/2: forward (−1, 0))
    const at = (x: number, z: number, yaw: number) => kioskInReach(x, z, yaw, 0, 0, 1, 0);
    assert.ok(at(1.5, 0, Math.PI / 2));
    assert.ok(at(1.5, 0.6, Math.PI / 2), 'a little to the side');
    assert.ok(!at(1.5, 0, -Math.PI / 2), 'turned away');
    assert.ok(!at(-1.5, 0, -Math.PI / 2), 'behind it');
    assert.ok(!at(4, 0, Math.PI / 2), 'too far');
});
