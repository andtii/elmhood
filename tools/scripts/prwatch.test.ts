import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReady, prEvents, snapshot, type GhPr, type PrSnap } from './prwatch-core.ts';

function gh(over: Partial<GhPr> = {}): GhPr {
  return {
    number: 7, title: 'Benches on Stortorget', state: 'OPEN', isDraft: false,
    headRefOid: 'abcdef1234567890', mergeStateStatus: 'CLEAN', author: { login: 'kim' },
    statusCheckRollup: [
      { name: 'scope', status: 'COMPLETED', conclusion: 'SUCCESS' },
      { name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' },
      { name: 'ok', status: 'COMPLETED', conclusion: 'SUCCESS' },
    ],
    comments: [], reviews: [],
    ...over,
  };
}

const snap = (over: Partial<GhPr> = {}) => snapshot(gh(over));
const names = (lines: string[]) => lines.map((l) => l.split(' ')[0]);

test('snapshot reads the ok check, failing jobs and notes in time order', () => {
  const s = snap({
    statusCheckRollup: [
      { name: 'test', status: 'COMPLETED', conclusion: 'FAILURE' },
      { name: 'server', status: 'COMPLETED', conclusion: 'SKIPPED' },
      { name: 'ok', status: 'COMPLETED', conclusion: 'FAILURE' },
    ],
    comments: [{ author: { login: 'b' }, body: 'later', createdAt: '2026-12-08T10:05:00Z' }],
    reviews: [
      { author: { login: 'a' }, body: 'first', submittedAt: '2026-12-08T10:00:00Z', state: 'COMMENTED' },
      { author: { login: 'c' }, body: 'draft', submittedAt: '', state: 'PENDING' },
    ],
  });
  assert.equal(s.ok, 'FAILURE');
  assert.deepEqual(s.failing, ['test']);
  assert.equal(s.sha, 'abcdef1');
  assert.deepEqual(s.notes.map((n) => n.author), ['a', 'b']);
});

test('a running ok check is PENDING, a missing one NONE', () => {
  assert.equal(snap({ statusCheckRollup: [{ name: 'ok', status: 'IN_PROGRESS', conclusion: '' }] }).ok, 'PENDING');
  assert.equal(snap({ statusCheckRollup: [] }).ok, 'NONE');
});

test('isReady needs open, not draft, ok green and a mergeable state', () => {
  assert.equal(isReady(snap()), true);
  assert.equal(isReady(snap({ isDraft: true })), false);
  assert.equal(isReady(snap({ mergeStateStatus: 'DIRTY' })), false);
  assert.equal(isReady(snap({ mergeStateStatus: 'UNSTABLE' })), true);
  assert.equal(isReady(snap({ statusCheckRollup: [{ name: 'ok', status: 'QUEUED' }] })), false);
});

test('first sight of a green pull request: NEW and READY', () => {
  assert.deepEqual(names(prEvents(undefined, snap())), ['NEW', 'READY']);
});

test('first sight does not replay comments older than the watch', () => {
  const s = snap({ comments: [
    { author: { login: 'x' }, body: 'old', createdAt: '2026-12-08T09:00:00Z' },
    { author: { login: 'y' }, body: 'new', createdAt: '2026-12-08T11:00:00Z' },
  ] });
  const ev = prEvents(undefined, s, '2026-12-08T10:00:00Z');
  assert.deepEqual(names(ev), ['NEW', 'READY', 'COMMENT']);
  assert.match(ev[2], /y: new/);
});

test('no change, no events', () => {
  const s = snap();
  assert.deepEqual(prEvents(s, s), []);
});

test('CI going from running to failed names the failing jobs', () => {
  const running = snap({ statusCheckRollup: [{ name: 'ok', status: 'IN_PROGRESS' }] });
  const failed = snap({ statusCheckRollup: [
    { name: 'typecheck', conclusion: 'FAILURE' }, { name: 'ok', conclusion: 'FAILURE' },
  ] });
  const ev = prEvents(running, failed);
  assert.deepEqual(names(ev), ['CI_FAILED']);
  assert.match(ev[0], /failing: typecheck/);
});

test('CI going green on the same commit: CI_PASSED and READY', () => {
  const running = snap({ statusCheckRollup: [{ name: 'ok', status: 'IN_PROGRESS' }] });
  assert.deepEqual(names(prEvents(running, snap())), ['CI_PASSED', 'READY']);
});

test('a push resets: PUSHED, then READY again once green', () => {
  const before = snap();
  const pushed = snap({ headRefOid: '1111111aaaa', statusCheckRollup: [{ name: 'ok', status: 'QUEUED' }] });
  assert.deepEqual(names(prEvents(before, pushed)), ['PUSHED']);
  const green = snap({ headRefOid: '1111111aaaa' });
  assert.deepEqual(names(prEvents(pushed, green)), ['CI_PASSED', 'READY']);
});

test('a push that fails again reports the failure again', () => {
  const failed = (sha: string) => snap({ headRefOid: sha, statusCheckRollup: [{ name: 'ok', conclusion: 'FAILURE' }] });
  assert.deepEqual(names(prEvents(failed('aaaaaaa1'), failed('bbbbbbb2'))), ['PUSHED', 'CI_FAILED']);
});

test('main moving on causes CONFLICT once', () => {
  const dirty = snap({ mergeStateStatus: 'DIRTY' });
  assert.deepEqual(names(prEvents(snap(), dirty)), ['CONFLICT']);
  assert.deepEqual(prEvents(dirty, dirty), []);
});

test('draft toggles, new reviews and comments', () => {
  const draft = snap({ isDraft: true });
  assert.deepEqual(names(prEvents(draft, snap())), ['UNDRAFT', 'READY']);
  const reviewed = snap({ reviews: [{ author: { login: 'm' }, body: 'Please fix the roof\nmore', submittedAt: '2026-12-08T12:00:00Z', state: 'CHANGES_REQUESTED' }] });
  const ev = prEvents(snap(), reviewed);
  assert.deepEqual(names(ev), ['REVIEW']);
  assert.equal(ev[0], 'REVIEW #7 abcdef1 m CHANGES_REQUESTED: Please fix the roof');
});

test('merged and closed end the story', () => {
  const merged: PrSnap = { ...snap(), state: 'MERGED' };
  assert.deepEqual(names(prEvents(snap(), merged)), ['MERGED']);
  assert.deepEqual(prEvents(merged, merged), []);
  assert.deepEqual(names(prEvents(snap(), snap({ state: 'CLOSED' }))), ['CLOSED']);
});

test('hidden markers in comments are left out of the line', () => {
  const s = snap({ comments: [{ author: { login: 'z' }, body: '<!-- marker -->\nRebased.', createdAt: '2026-12-08T12:00:00Z' }] });
  assert.match(prEvents(snap(), s)[0], /z: Rebased\.$/);
});
