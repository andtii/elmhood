// The release asks again after a dropped connection, stops on a real answer, never merges twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterCi, afterMergeFailed, askAgain, transient, TRIES, waitBefore } from './releaseRetry.ts';

const dropped = [
  'Post "https://api.github.com/graphql": net/http: TLS handshake timeout',
  'error connecting to api.github.com\nread tcp 10.0.0.2:443: connection reset by peer',
  'HTTP 502: Bad Gateway (https://api.github.com/repos/andtii/elmhood/actions/runs)',
  'Get "https://api.github.com/": dial tcp: lookup api.github.com: no such host',
  'fatal: unable to access \'https://github.com/andtii/elmhood/\': Could not resolve host: github.com',
  'request failed: unexpected EOF',
];
const answers = [
  'GraphQL: Could not resolve to a PullRequest with the number of 9999. (repository.pullRequest)',
  'X Pull request andtii/elmhood#12 is not mergeable: the merge commit cannot be cleanly created.',
  'GraphQL: Head branch was modified. Review and try the merge again. (mergePullRequest)',
  'HTTP 404: Not Found (https://api.github.com/repos/andtii/elmhood/pulls/0)',
  '',
];

test('a dropped connection is asked again, a real answer is not', () => {
  for (const out of dropped) assert.equal(transient(out), true, out);
  for (const out of answers) assert.equal(transient(out), false, out);
});

test('asked again a few times, waiting longer each time, then given up', () => {
  const out = dropped[0]!;
  assert.equal(askAgain(1, out), true);
  assert.equal(askAgain(TRIES - 1, out), true);
  assert.equal(askAgain(TRIES, out), false);
  assert.ok(waitBefore(2) > waitBefore(1));
  assert.ok(waitBefore(20) <= 60_000);
  let total = 0;
  for (let n = 1; n < TRIES; n++) total += waitBefore(n);
  assert.ok(total >= 60_000 && total <= 5 * 60_000, `${total} ms of waiting in all`);
});

test('a merge whose answer was lost is counted, never sent again', () => {
  // GitHub merged it, then the connection dropped
  assert.equal(afterMergeFailed(dropped[0]!, 'MERGED', 1), 'merged');
  assert.equal(afterMergeFailed(answers[1]!, 'MERGED', 1), 'merged');
  // still open after a dropped connection: once more
  assert.equal(afterMergeFailed(dropped[0]!, 'OPEN', 1), 'again');
  assert.equal(afterMergeFailed(dropped[0]!, null, 1), 'again');
  // a real refusal, or tried enough: skipped as before
  assert.equal(afterMergeFailed(answers[1]!, 'OPEN', 1), 'skip');
  assert.equal(afterMergeFailed(answers[2]!, 'OPEN', 1), 'skip');
  assert.equal(afterMergeFailed(dropped[0]!, 'OPEN', TRIES), 'skip');
  assert.equal(afterMergeFailed(dropped[0]!, 'CLOSED', 1), 'skip');
});

test('CI on main: only a green run is deployed, and a run dropped for a newer merge leads to that one', () => {
  for (const ci of ['', 'queued ', 'pending ', 'in_progress ']) assert.equal(afterCi(ci, true), 'wait', ci);
  assert.equal(afterCi('completed success', true), 'deploy');
  assert.equal(afterCi('completed cancelled', true), 'newer');
  assert.equal(afterCi('completed cancelled', false), 'stop');
  for (const ci of ['failure', 'timed_out', 'skipped', 'startup_failure']) assert.equal(afterCi(`completed ${ci}`, true), 'stop', ci);
});
