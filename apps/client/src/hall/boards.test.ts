import { test } from 'vitest';
import assert from 'node:assert/strict';
import { NO_WISHES, type News, type WishBoard } from '@elmhood/protocol';
import { cardAt, cardRects, CARDS_MOST, dotText, newsNext, newsUp, NEWS_EVERY, PLANNED, rowsUp, ROWS_EVERY, ticketOf, turnAt } from './boards.ts';

const NOW = 1_800_000_000_000;
const news = (id: string, wish?: number): News => ({ id, title: id, text: 't', date: '2026-12-01', picture: true, ...(wish ? { wish } : {}) });
const work = (n: number | undefined, title: string, state: 'building' | 'testing' = 'building', active = NOW) => ({ ...(n ? { n } : {}), title, state, lane: 'x', since: active, active });

test('cards never meet, stay on the board, and are found where they are', () => {
    for (const n of [0, 1, 6, 7, 12, 13, 20, 50]) {
        const r = cardRects(n);
        assert.equal(r.length, Math.min(n, CARDS_MOST));
        r.forEach((a, i) => {
            assert.ok(a.x >= PLANNED.left - 1e-6 && a.x + a.w <= PLANNED.right + 1e-6 && a.y >= PLANNED.top - 1e-6 && a.y + a.h <= PLANNED.bottom + 1e-6, `${n}: ${i}`);
            for (const b of r.slice(i + 1)) assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y, `${n}: ${i}`);
            assert.equal(cardAt(n, (a.x + a.w / 2) / PLANNED.w, 1 - (a.y + a.h / 2) / PLANNED.h), i);
        });
    }
    assert.equal(cardAt(6, 0.5, 0.95), -1, 'the title');
    assert.equal(cardAt(1, 0.9, 0.5), -1, 'no card there');
});

test('the news goes round the newest six, the next three beside it', () => {
    const l = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => news(x));
    assert.equal(newsUp([], NOW), null);
    const seen = new Set(Array.from({ length: 12 }, (_, i) => newsUp(l, NOW + i * NEWS_EVERY)!.id));
    assert.deepEqual([...seen].sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
    assert.deepEqual(newsNext(l, l[4]!).map((n) => n.id), ['f', 'a', 'b']);
    assert.deepEqual(newsNext(l.slice(0, 2), l[0]!).map((n) => n.id), ['b']);
    assert.deepEqual(newsNext(l.slice(0, 1), l[0]!), []);
    assert.equal(turnAt(0, NOW, 5), 0);
});

test('Byggs nu calls two at a time', () => {
    const b: WishBoard = { ...NO_WISHES, building: [work(305, 'A', 'testing'), work(undefined, 'Minigolf'), work(7, 'C'), work(8, 'old', 'building', NOW - 3 * 86_400_000)] };
    const pages = [0, 1].map((i) => rowsUp(b, (Math.floor(NOW / ROWS_EVERY / 2) * 2 + i) * ROWS_EVERY));
    assert.deepEqual(pages[0]!.map((r) => [r.number, r.desk, r.testing]), [['305', '1', true], ['NY', '2', false]]);
    assert.deepEqual(pages[1]!.map((r) => [r.number, r.desk]), [['7', '3']], 'what lay for days isn\'t there');
    assert.deepEqual(rowsUp(NO_WISHES, NOW), []);
});

test('a note\'s ticket says how far its wish has come', () => {
    const b: WishBoard = { ...NO_WISHES, notes: { a: 1, b: 2, c: 3, d: 4 }, planned: [{ n: 2, title: 'x', by: '', at: 0 }, { n: 30, of: 3, title: 'y', by: '', at: 0 }], building: [work(4, 'z', 'testing')] };
    const at = (id: string, n: News[] = []) => ticketOf(id, b, n, NOW);
    assert.equal(at('new'), null);
    assert.deepEqual(at('a'), { n: 1, stage: 0, what: '' });
    assert.equal(at('b')!.stage, 1);
    assert.equal(at('c')!.stage, 1, 'a part of it is planned');
    assert.deepEqual(at('d'), { n: 4, stage: 2, what: 'Testas' });
    assert.deepEqual(at('a', [news('Diskgolf', 1)]), { n: 1, stage: 3, what: 'Diskgolf' });
});

test('the dot display has every figure', () => {
    for (const c of '0123456789NY') assert.ok(dotText(c).length > 6 && dotText(c).every(([x, y]) => x >= 0 && x < 5 && y >= 0 && y < 7), c);
    assert.equal(new Set([...'0123456789NY'].map((c) => JSON.stringify(dotText(c)))).size, 12);
    assert.equal(Math.max(...dotText('217').map((d) => d[0])), 16);
});
