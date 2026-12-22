// The release takes the newest green commit at once, and waits only when there is none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choose, ciState, liveCommit, type CiRun } from './releaseChoose.ts';

const run = (headSha: string, status: string, conclusion: string | null = null): CiRun => ({ headSha, status, conclusion });
const green = (s: string) => run(s, 'completed', 'success'), red = (s: string) => run(s, 'completed', 'failure');
const dropped = (s: string) => run(s, 'completed', 'cancelled'), going = (s: string) => run(s, 'in_progress');

test('the newest green one goes out at once, and what is newer is told of', () => {
  // main as it was on 2026-12-22 02:28: a merge waiting, two dropped, one under way, a green one
  assert.deepEqual(choose(['e', 'd', 'c', 'b', 'a'], [run('e', 'pending', ''), dropped('d'), dropped('c'), going('b'), green('a')]), {
    next: 'deploy', sha: 'a',
    left: [{ sha: 'e', ci: 'waiting' }, { sha: 'd', ci: 'dropped' }, { sha: 'c', ci: 'dropped' }, { sha: 'b', ci: 'waiting' }],
  });
  assert.deepEqual(choose(['b', 'a'], [green('b'), green('a')]), { next: 'deploy', sha: 'b', left: [] });
  assert.deepEqual(choose(['b', 'a'], [red('b'), green('a')]), { next: 'deploy', sha: 'a', left: [{ sha: 'b', ci: 'red' }] });
});

test('only the commits that may be deployed count: a green one that is live already is not among them', () => {
  assert.equal(choose(['b'], [going('b'), green('a')]).next, 'wait');
});

test('with none green it waits while one may still be, and stops when none can', () => {
  for (const s of ['queued', 'pending', 'in_progress', 'waiting', 'requested']) assert.equal(choose(['a'], [run('a', s)]).next, 'wait', s);
  assert.equal(choose(['b', 'a'], [red('a')]).next, 'wait');              // the newest has no run yet
  assert.equal(choose(['b', 'a'], [red('b'), going('a')]).next, 'wait');
  assert.equal(choose(['b', 'a'], [going('b'), dropped('a')]).next, 'wait');
  assert.equal(choose(['b', 'a'], [red('b')]).next, 'stop');              // an older one gets none any more
  assert.equal(choose(['b', 'a'], [dropped('b'), dropped('a')]).next, 'stop');
  for (const c of ['failure', 'timed_out', 'skipped', 'startup_failure']) assert.equal(choose(['a'], [run('a', 'completed', c)]).next, 'stop', c);
  assert.equal(choose([], []).next, 'stop');
});

test('a commit with several runs is green when one was', () => {
  assert.equal(ciState('a', [going('a'), green('a')]), 'green');
  assert.equal(ciState('a', [going('a'), red('a')]), 'waiting');
  assert.equal(ciState('a', [dropped('a'), red('a')]), 'red');
});

test('what the live site says it runs', () => {
  assert.equal(liveCommit('4e465db0a1b2'), '4e465db0a1b2');
  for (const h of [null, '', 'dev', '--upload-pack=x', '4e46']) assert.equal(liveCommit(h), '', String(h));
});
