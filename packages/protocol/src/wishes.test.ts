import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueBody, issueTitle, NOTE_LABEL } from './noteIssues.ts';
import type { Note } from './notes.ts';
import {
  activeWork, claimBranch, DONE_LABEL, HIDDEN_LABEL, IDLE_MS, NO_WISHES, partOf, PLANNED_LABEL, readBoard, sameBoard, wishBoard, WishesFeed, wishedBy, wishTitle,
  type ClaimText, type GhIssue, type GhPull, type WishBoard,
} from './wishes.ts';

const NOW = Date.parse('2026-12-12T12:00:00Z'), HOUR = 3600_000;
const note = (id: string, text: string, author = 'Ronnie'): Note => ({ id, board: 'vanthallen', text, author, colour: '#ffe873', u: 0.5, v: 0.5, tilt: 0, mentions: [], at: NOW });
const issue = (number: number, title: string, labels: string[] = [], over: Partial<GhIssue> = {}): GhIssue =>
  ({ number, title, state: 'open', body: null, created_at: new Date(NOW + number).toISOString(), labels: labels.map((name) => ({ name })), ...over });
const ofNote = (number: number, n: Note, labels: string[] = []) => issue(number, issueTitle(n), [NOTE_LABEL, ...labels], { body: issueBody(n) });
const claim = (file: string, lines: string, pushed: number | null = NOW - HOUR): ClaimText =>
  ({ file: `claims/${file}.md`, text: `# Claim\n\n- owner: a\n- claimed: ${new Date(NOW - 3 * HOUR).toISOString()}\n${lines}\n\nNotes:\n`, pushed });
const pull = (number: number, ref: string, draft = false): GhPull => ({ number, title: 'x', created_at: '', updated_at: new Date(NOW - HOUR).toISOString(), draft, head: { ref } });

test('titles and writers come out of the issues the notes became', () => {
  const n = note('a1', 'biltrafik från @verkligheten, #5 i realtid', 'Ron *Å*');
  assert.equal(wishTitle(issueTitle(n)), 'Biltrafik från @verkligheten, #5 i realtid');
  assert.equal(wishedBy(issueBody(n)), 'Ron Å');
  assert.equal(wishedBy('something else'), '');
  assert.equal([...wishTitle('x'.repeat(200))].length, 80);
  assert.equal(partOf('Skate och bmx\n\nÖnskat i #217'), 217);
  assert.equal(partOf('se #217'), undefined);
});

test('only what the owner labelled is planned, oldest first', () => {
  const b = wishBoard(NOW, [
    ofNote(218, note('b', 'Tågtavlan')), ofNote(217, note('c', 'Spel'), [PLANNED_LABEL]),
    issue(230, 'Skate och bmx', [PLANNED_LABEL], { body: 'Önskat i #217' }),
    issue(231, 'Klar sak', [PLANNED_LABEL, DONE_LABEL]), issue(232, 'Stängd', [PLANNED_LABEL], { state: 'closed' }),
    issue(233, 'En PR', [PLANNED_LABEL], { pull_request: {} }),
  ], [], []);
  assert.deepEqual(b.planned.map((w) => [w.n, w.title, w.by, w.of]), [[217, 'Spel', 'Ronnie', undefined], [230, 'Skate och bmx', 'Ronnie', 217]]);
  assert.deepEqual(b.notes, { b: 218, c: 217 });
  assert.deepEqual(b.building, []);
});

test('a claim with a wish moves it to Byggs nu; its pull request makes it tested', () => {
  const issues = [issue(217, 'Diskgolf', [PLANNED_LABEL])], claims = [claim('core-games', '- wish: 217'), claim('+0_+0', '- what: ny lobby'), claim('core-hall', '')];
  let b = wishBoard(NOW, issues, [], claims);
  assert.deepEqual(b.planned, []);
  assert.deepEqual(b.building.map((w) => [w.n, w.title, w.state, w.lane]), [[undefined, 'Ny lobby', 'building', '+0_+0'], [217, 'Diskgolf', 'building', 'games']]);
  b = wishBoard(NOW, issues, [pull(300, 'core/games')], claims);
  assert.deepEqual(b.building.map((w) => [w.title, w.state]), [['Diskgolf', 'testing'], ['Ny lobby', 'building']]);
  // a draft isn't ready to be tested
  assert.equal(wishBoard(NOW, issues, [pull(300, 'core/games', true)], claims).building.some((w) => w.state === 'testing'), false);
});

test('work left lying for a day leaves the board and its wish is planned again', () => {
  const issues = [issue(217, 'Diskgolf', [PLANNED_LABEL])], idle = [{ ...claim('core-games', '- wish: 217'), pushed: NOW - 2 * IDLE_MS }];
  idle[0]!.text = idle[0]!.text.replace(/- claimed: .*/, `- claimed: ${new Date(NOW - 3 * IDLE_MS).toISOString()}`);
  const b = wishBoard(NOW, issues, [], idle);
  assert.deepEqual(activeWork(b, NOW), []);
  assert.deepEqual(b.planned.map((w) => w.n), [217]);
  // but not while it waits to be let in
  assert.equal(activeWork(wishBoard(NOW, issues, [pull(1, 'core/games')], idle), NOW).length, 1);
});

test('who wished what is in the news', () => {
  const b = wishBoard(NOW, [ofNote(217, note('c', 'Spel')), issue(230, 'Skate', [], { state: 'closed', body: 'Önskat i #217' })], [], [], [230, 999]);
  assert.deepEqual(b.told, { 230: { by: 'Ronnie', at: NOW + 230 } });
  assert.deepEqual(readBoard(JSON.parse(JSON.stringify(b)))!.told, b.told);
});

test('a note whose issue is labelled dold is hidden, open or closed, and only a note is', async () => {
  const gone = { ...ofNote(3, note('c', 'C'), [HIDDEN_LABEL]), state: 'closed' };
  const b = wishBoard(NOW, [ofNote(1, note('a', 'A')), ofNote(2, note('b', 'B'), [HIDDEN_LABEL]), gone, issue(4, 'D', [HIDDEN_LABEL])], [], []);
  assert.deepEqual(b.hidden, ['b', 'c']);
  assert.deepEqual(readBoard(JSON.parse(JSON.stringify(b)))!.hidden, ['b', 'c']);
  assert.deepEqual(readBoard({ ...b, hidden: [1, 'x y', 'ok'] })!.hidden, ['ok']);
  // a file from before there were any
  assert.deepEqual(readBoard({ ...b, hidden: undefined })!.hidden, []);
  const feed = new WishesFeed({ fetch: (async () => Response.json(b)) as unknown as typeof fetch });
  assert.deepEqual([...await feed.hidden(NOW)], ['b', 'c']);
});

test('claim files are their branches', () => {
  assert.equal(claimBranch('claims/+0_+0.md'), 'tile/+0_+0');
  assert.equal(claimBranch('claims/core-town-kit.md'), 'core/town-kit');
  // a tile's claim for a branch with a word after the id: that branch; nothing else of another lane
  assert.equal(claimBranch('claims/-1_-2.md', '- branch: tile/-1_-2-darts\n'), 'tile/-1_-2-darts');
  assert.equal(claimBranch('claims/-1_-2.md', '- branch: tile/-1_-2\n'), 'tile/-1_-2');
  assert.equal(claimBranch('claims/-1_-2.md', '- branch: tile/+0_+0-x\n'), 'tile/-1_-2');
  assert.equal(claimBranch('claims/core-hall.md', '- branch: core/hall-x\n'), 'core/hall');
  assert.equal(claimBranch('claims/site-stenbrohult.md'), 'site/stenbrohult');
});

test('reading the file: what isn\'t as it should be is left out', () => {
  const b = wishBoard(NOW, [ofNote(217, note('c', 'Spel'), [PLANNED_LABEL])], [], [claim('core-x', '- what: Minigolf')]);
  const back = readBoard(JSON.parse(JSON.stringify(b)))!;
  assert.deepEqual(back, b);
  assert.ok(sameBoard(back, { ...b, at: 5 }));
  assert.equal(readBoard('x'), null);
  assert.equal(readBoard({ planned: [] }), null);
  const odd = readBoard({ planned: [null, { n: 'x', title: 'a' }, { n: 3, title: 'y'.repeat(500), by: 7 }], building: [{ title: '' }, { title: 'b', state: 'odd' }], notes: { 'a b': 1, ok: 2, no: -1 } })!;
  assert.equal(odd.planned.length, 1);
  assert.equal(odd.planned[0]!.title.length, 80);
  assert.equal(odd.planned[0]!.by, '');
  assert.deepEqual(odd.building.map((w) => w.state), ['building']);
  assert.deepEqual(odd.notes, { ok: 2 });
});

test('the feed reads at most once a minute, keeps what it had when GitHub is away, and waits longer then', async (t) => {
  t.mock.method(console, 'warn', () => {});
  let reads = 0, down = false, kept: WishBoard | null = null;
  const board: WishBoard = { ...NO_WISHES, at: NOW, planned: [{ n: 1, title: 'A', by: '', at: 0 }] };
  const io = { fetch: (async () => { reads++; return down ? new Response('', { status: 500 }) : Response.json(board); }) as unknown as typeof fetch, get: async () => kept, put: async (b: WishBoard) => { kept = b; } };
  const feed = new WishesFeed(io);
  const at = async (f: WishesFeed, now: number) => (await (await f.reply(now)).json()) as WishBoard;
  assert.equal((await at(feed, NOW)).planned.length, 1);
  await at(feed, NOW + 30_000);
  assert.equal(reads, 1);
  down = true;
  assert.equal((await at(feed, NOW + 61_000)).planned.length, 1, 'the last good one');
  await at(feed, NOW + 130_000);
  assert.equal(reads, 2, 'two minutes after a failure');
  // a new feed (the Worker was restarted) starts from what was kept
  assert.equal((await at(new WishesFeed(io), NOW)).planned.length, 1);
  assert.deepEqual(await at(new WishesFeed({ fetch: io.fetch }), NOW), NO_WISHES);
});

test('people asking at once make one read', async () => {
  let reads = 0;
  const feed = new WishesFeed({ fetch: (async () => { reads++; await new Promise((r) => setTimeout(r, 5)); return Response.json(NO_WISHES); }) as unknown as typeof fetch });
  await Promise.all([feed.reply(NOW), feed.reply(NOW), feed.reply(NOW + 1)]);
  assert.equal(reads, 1);
});
