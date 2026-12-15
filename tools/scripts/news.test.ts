import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { News } from '../../packages/protocol/src/news.ts';
import { beyondProblems, jpegSize, readNews } from './newsFiles.ts';
import { doneSteps, wishesToMark, type MarkedIssue } from './wishesDone.ts';

/** the headers of a JPEG of that size, without its picture */
const jpeg = (w: number, h: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc4, 0, 3, 0, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 0, 0, 0]);

test('the news in news/ is as it should be', () => {
  assert.deepEqual(readNews().problems, []);
});

test('no piece of news sends anyone outside the kommun, or tells of a place there', () => {
  const { news } = readNews();
  assert.ok(news.length > 100);
  for (const n of news) assert.deepEqual(beyondProblems(n), [], n.id);
  // Osby's square, Killeberg's station; Diö's is inside
  assert.equal(beyondProblems({ title: 'Torget', text: 'Gå dit.', at: { x: -8992, z: 18519 } }).length, 1);
  assert.equal(beyondProblems({ title: 'Sök', text: 'Skriv Storgatan Killeberg.', at: { x: -2545, z: 8433 } }).length, 2);
  assert.deepEqual(beyondProblems({ title: 'Krösatåget', text: 'Tågen till Växjö och Hässleholm.', at: { x: 4852, z: -9090 } }), []);
});

test('a JPEG\'s size', () => {
  assert.deepEqual(jpegSize(jpeg(1280, 720)), { w: 1280, h: 720 });
  assert.equal(jpegSize(Buffer.from('a PNG or something else')), null);
  assert.equal(jpegSize(Buffer.from([0xff, 0xd8])), null);
});

test('what is wrong with a news folder is said file by file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'elmhood-news-'));
  try {
    const n = { title: 'A', text: 'B', date: '2026-12-01' };
    writeFileSync(join(dir, 'ok.json'), JSON.stringify(n)); writeFileSync(join(dir, 'ok.jpg'), jpeg(1280, 720)); writeFileSync(join(dir, 'ok.small.jpg'), jpeg(320, 180));
    assert.deepEqual(readNews(dir), { news: [{ ...n, id: 'ok', picture: true, small: true }], problems: [] });
    writeFileSync(join(dir, 'small.json'), JSON.stringify(n)); writeFileSync(join(dir, 'small.jpg'), jpeg(640, 360)); writeFileSync(join(dir, 'small.small.jpg'), jpeg(320, 180));
    writeFileSync(join(dir, 'thumbless.json'), JSON.stringify(n)); writeFileSync(join(dir, 'thumbless.jpg'), jpeg(1280, 720));
    writeFileSync(join(dir, 'wide.json'), JSON.stringify(n)); writeFileSync(join(dir, 'wide.jpg'), jpeg(1280, 720)); writeFileSync(join(dir, 'wide.small.jpg'), jpeg(640, 360));
    writeFileSync(join(dir, 'bare.json'), JSON.stringify(n));
    writeFileSync(join(dir, 'broken.json'), '{');
    writeFileSync(join(dir, 'lone.jpg'), jpeg(1280, 720));
    writeFileSync(join(dir, 'film.mp4'), '');
    const r = readNews(dir);
    assert.deepEqual(r.problems.map((p) => p.split(':')[0]).sort(), ['news/bare.json', 'news/broken.json', 'news/film.mp4', 'news/lone.jpg', 'news/small.json', 'news/wide.json']);
    assert.deepEqual(r.news.map((x) => [x.id, x.picture]), [['bare', false], ['ok', true], ['small', true], ['thumbless', true], ['wide', true]]);
  } finally { rmSync(dir, { recursive: true }); }
});

const news = (over: Partial<News>): News => ({ id: 'diskgolf', title: 'Diskgolf', text: 'Kasta.', date: '2026-12-11', picture: true, wish: 217, ...over });
const issue = (over: Partial<MarkedIssue> = {}): MarkedIssue => ({ state: 'OPEN', labels: [], comments: [], ...over });

test('a release tells the wishes it made real, once', () => {
  const now = Date.parse('2026-12-12');
  assert.deepEqual(wishesToMark([news({}), news({ wish: undefined }), news({ date: '2026-01-01' }), news({ history: true, kind: 'game' })], now).length, 1);
  const planned = doneSteps(news({}), issue({ labels: [{ name: 'planerad' }] }));
  assert.deepEqual(planned.map((s) => s.slice(0, 3)), [['issue', 'comment', '217'], ['issue', 'edit', '217'], ['issue', 'close', '217']]);
  // a note nobody planned may hold other wishes too: it stays open
  const only = doneSteps(news({}), issue());
  assert.deepEqual(only.map((s) => s[1]), ['comment']);
  assert.deepEqual(doneSteps(news({}), issue({ comments: [{ body: only[0]!.at(-1)! }] })), []);
});
