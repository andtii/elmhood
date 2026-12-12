import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newsMissing, newsProblems, noNews, sortNews, type News } from './news.ts';

const good = { title: 'Diskgolf på nio hål', text: 'Kasta ensam eller i grupp.', date: '2026-12-11', wish: 217, at: { x: 1, z: -2, yaw: 0.5 } };

test('a news file is checked field by field', () => {
  assert.deepEqual(newsProblems('diskgolf', good), []);
  assert.deepEqual(newsProblems('diskgolf', { title: 'a', text: 'b', date: '2026-12-11' }), []);
  for (const [id, o] of [
    ['Disk Golf', good], ['x1', []], ['x1', null], ['x1', { ...good, title: '' }], ['x1', { ...good, title: 'å'.repeat(49) }],
    ['x1', { ...good, text: 'a\nb' }], ['x1', { ...good, date: '11 december' }], ['x1', { ...good, date: '2026-13-41' }], ['x1', { ...good, wish: '217' }],
    ['x1', { ...good, at: { x: 1 } }], ['x1', { ...good, at: { x: 1, z: 2, yaw: 'n' } }], ['x1', { ...good, colour: 'red' }],
  ] as const) assert.equal(newsProblems(id, o).length, 1, `${id} ${JSON.stringify(o)}`);
});

test('newest first, the same order everywhere', () => {
  const n = (id: string, date: string): News => ({ ...good, id, date, picture: true });
  assert.deepEqual(sortNews([n('b', '2026-12-01'), n('c', '2026-12-09'), n('a', '2026-12-01')]).map((x) => x.id), ['c', 'a', 'b']);
});

test('a pull request tells its news, or why there is none', () => {
  assert.equal(newsMissing(['news/diskgolf.json', 'news/diskgolf.jpg'], ''), null);
  assert.equal(newsMissing([], 'What changed.\n\nNyhet: ingen, bara tester'), null);
  assert.equal(newsMissing([], '**Nyhet:** ingen, only CI'), null);
  assert.match(newsMissing([], 'What changed.')!, /pnpm news new/);
  assert.match(newsMissing(['news/diskgolf.jpg', 'news/README.md', ''], null)!, /no news/);
  assert.equal(noNews('Nyhet: ingen'), null, 'say why');
  assert.equal(noNews('- Nyhet: ingen, a refactoring'), 'a refactoring');
  assert.equal(noNews('Nyhet: ingenting att se'), null);
});
