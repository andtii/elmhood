import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GitHubError, type GitHubRest } from '../../packages/protocol/src/githubRest.ts';
import { NO_WISHES, wishBoard, type GhIssue } from '../../packages/protocol/src/wishes.ts';
import { isRateLimit, whileGitHubAnswers } from './workflowGitHub.ts';
import { issuesFor, readByGit } from './wishesRead.ts';

const PUSHED = Date.parse('2026-12-20T10:00:00Z');

test('the claims, when their branches were pushed to and the last board come by git alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wishes-test-'));
  const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], {
    cwd: dir, stdio: 'pipe', encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: '2026-12-20T10:00:00Z' },
  });
  const branch = (name: string, files: Record<string, string>) => {
    git('checkout', '-q', '--orphan', name);
    for (const [f, text] of Object.entries(files)) { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), text); git('add', f); }
    git('commit', '-q', '--allow-empty', '-m', name);
    git('rm', '-rq', '--cached', '--ignore-unmatch', '.');
  };
  try {
    git('init', '-q');
    branch('core/hall', { 'a.txt': 'a' });
    assert.deepEqual(readByGit(dir), { claims: [], old: null, hasBranch: false });
    branch('claims', {
      'claims/README.md': '- wish: 1\n', 'claims/core-hall.md': '- wish: 217\n', 'claims/+0_+0.md': '- what: Åländsk båt\n', 'claims/core-rail.md': '- owner: x\n',
    });
    branch('wishes', { 'wishes.json': '{"at":1}\n' });
    const r = readByGit(dir);
    assert.deepEqual(r.claims, [
      { file: 'claims/+0_+0.md', text: '- what: Åländsk båt\n', pushed: null },
      { file: 'claims/core-hall.md', text: '- wish: 217\n', pushed: PUSHED },
    ]);
    assert.equal(r.old, '{"at":1}\n');
    assert.equal(r.hasBranch, true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const issue = (number: number, o: Partial<GhIssue> = {}): GhIssue => ({ number, title: `Wish ${number}`, state: 'closed', body: null, created_at: '2026-12-01T00:00:00Z', labels: [], ...o });
const note = (id: string, by: string) => `— **${by}** på anslagstavlan\n<!-- elmhood-note:${id} -->`;

/** a GitHub with these issues, that writes down what it is asked */
function github(all: GhIssue[]) {
  const asked: string[] = [];
  const gh = (async (_: string, path: string) => {
    asked.push(path);
    const q = new URL(path, 'http://x');
    const one = /^\/issues\/(\d+)$/.exec(q.pathname);
    if (one) { const i = all.find((x) => x.number === Number(one[1])); if (!i) throw new GitHubError(404, 'GitHub GET: 404'); return i; }
    const label = q.searchParams.get('labels'), page = Number(q.searchParams.get('page'));
    return all.filter((i) => (q.searchParams.get('state') === 'all' || i.state === 'open') && (!label || i.labels.includes(label))).slice(100 * (page - 1), 100 * page);
  }) as GitHubRest;
  return { gh, asked };
}

test('the few issues that can be on the board give the same board as all of them', async () => {
  const many = Array.from({ length: 300 }, (_, k) => issue(1000 + k));
  const all = [
    issue(900, { title: 'Båt', state: 'open', labels: ['planerad'], body: 'Önskat i #40' }), issue(800, { body: 'Önskat i #41' }), issue(700, { title: 'Pool' }),
    issue(600, { body: note('gone', 'Bo') }), issue(41, { body: note('b', 'Cia') }), issue(40, { state: 'open', labels: ['anslagstavlan'], body: note('a', 'Ann') }), ...many,
  ].sort((a, b) => b.number - a.number);
  const claims = [{ file: 'claims/core-pool.md', text: '- wish: 700\n- claimed: 2026-12-19T00:00:00Z\n', pushed: null }], news = [800, 600, 555];
  const whole = wishBoard(1, all, [], claims, news);
  const first = github(all), a = await issuesFor(first.gh, claims, news, null);
  assert.deepEqual(wishBoard(1, a.issues, [], claims, news), whole);
  assert.equal(whole.told[800].by, 'Cia');
  // two lists, the claim's, the news' three (one there isn't) and the note one of them is a part of
  assert.equal(first.asked.length, 7);
  // the next run has the news' from the last board
  const second = github(all), b = await issuesFor(second.gh, claims, news, whole), board = wishBoard(1, b.issues, [], claims, news);
  assert.deepEqual({ ...board, told: { ...b.told, ...board.told } }, whole);
  assert.deepEqual(second.asked.filter((p) => /\d$/.test(p) && !p.includes('?')).sort(), ['/issues/555', '/issues/700']);
  // and an empty board to go by is as none
  assert.equal((await issuesFor(github(all).gh, claims, news, NO_WISHES)).issues.length, a.issues.length);
});

test('with the hour\'s calls used up a run ends with a warning; any other fault is still one', async () => {
  const said: string[] = [], run = (e: Error) => whileGitHubAnswers(async () => { throw e; }, (s) => said.push(s));
  await run(new GitHubError(403, 'GitHub GET /issues: 403 {"message":"API rate limit exceeded for installation."}'));
  assert.equal(said.length, 1);
  assert.match(said[0], /^::warning::/);
  await assert.rejects(run(new GitHubError(403, 'GitHub GET /issues: 403 Resource not accessible by integration')));
  await assert.rejects(run(new Error('rate limit')));
  assert.equal(isRateLimit('GitHub POST /issues: 429 {"message":"You have exceeded a secondary rate limit"}'), true);
  assert.equal(said.length, 1);
});
