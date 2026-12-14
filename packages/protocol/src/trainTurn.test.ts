import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GO_AFTER, GO_TOLD, settleGo, type GoKept } from './trainGo.ts';
import { busyAt } from './freight.ts';
import { changesAt, turnsBack } from './trainTurn.ts';
import type { TrainCall } from './trains.ts';

const A = 1_000_000_000, MIN = 60_000;
// 11902 and 11909 as they run on weekdays: in at 08:46, out at 08:58
const base: TrainCall = { id: '', ident: '', kind: 'pagatag', product: 'Pågatågen Exp', operator: 'ARRIVA', from: 'Hässleholm', to: 'Älmhult', dir: 'N', track: '2' };
const came = (o: Partial<TrainCall> = {}): TrainCall => ({ ...base, id: '11902', ident: '11902', arr: A, ...o });
const back = (o: Partial<TrainCall> = {}): TrainCall => ({ ...base, id: '11909', ident: '11909', from: 'Älmhult', to: 'Hässleholm', dir: 'S', dep: A + 12 * MIN, ...o });
const pairs = (...l: TrainCall[]) => [...turnsBack(l)].map(([id, b]) => [id, b.id]);

test('a set goes back as the first train of its kind from its track', () => {
  assert.deepEqual(pairs(back(), came()), [['11902', '11909']]);
  assert.deepEqual(pairs(came(), back({ id: 'later', dep: A + 40 * MIN }), back()), [['11902', '11909']]);
  assert.deepEqual(pairs(came(), back({ track: '1' })), []);
  assert.deepEqual(pairs(came(), back({ kind: 'krosatag' })), []);
  assert.deepEqual(pairs(came(), back({ dep: A - MIN })), [], 'not one that left before');
  assert.deepEqual(pairs(came(), back({ dep: A + 100 * MIN })), [], 'nor one much later');
  assert.deepEqual(pairs(came(), came({ id: '11904', arr: A + 5 * MIN }), back(), back({ id: '11911', dep: A + 30 * MIN })), [['11902', '11909'], ['11904', '11911']], 'each its own');
});

test('a late train or a new estimate never parts them, a cancelled one does', () => {
  assert.equal(pairs(came({ arrEst: A + 30 * MIN }), back()).length, 1);
  assert.equal(pairs(came(), back({ depEst: A + 120 * MIN })).length, 1);
  assert.equal(pairs(came(), back({ canceled: true })).length, 0);
  assert.equal(pairs(came(), back({ canceled: true, go: A + 12 * MIN })).length, 1, 'it was leaving already');
  assert.equal(pairs(came({ canceled: true }), back()).length, 0);
});

test('it is the other train three minutes after it came, with a minute left at the least', () => {
  assert.equal(changesAt(A, A + 12 * MIN), A + 3 * MIN);
  assert.equal(changesAt(A, A + 3 * MIN), A + 2 * MIN);
  assert.equal(changesAt(A, A + 70_000), A + 30_000);
  // never before it has come in, and never moved by a departure that can still move
  for (let go = MIN; go < 20 * MIN; go += 5000) {
    const at = changesAt(A, A + go);
    assert.ok(at >= A + 30_000 && at < A + go);
    if (at < A + 3 * MIN) assert.ok(go - (at - A) < GO_TOLD);
  }
});

test('it doesn\'t go back before it has come in', () => {
  const kept = new Map<string, GoKept>();
  const go = (now: number, c: TrainCall, b = back()) => { const l = [c, b]; settleGo(l, kept, now); return b.go; };
  const due = A + 12 * MIN + GO_AFTER;
  assert.equal(go(A - 10 * MIN, came()), due);
  assert.equal(go(A, came({ arrEst: A + 20 * MIN })), A + 21 * MIN + GO_AFTER, 'twenty minutes late, and nobody has said that it leaves later');
  assert.equal(go(A + 20 * MIN, came({ arrAct: A + 20 * MIN })), A + 21 * MIN + GO_AFTER);
  // told to leave, and the set is later still
  const now = A + 21 * MIN + GO_AFTER - 30_000;
  assert.equal(go(now, came({ arrEst: A + 24 * MIN })), A + 25 * MIN + GO_AFTER);
});

test('freight keeps off its track until it has gone back', () => {
  const [a] = busyAt([came(), back({ go: A + 13 * MIN })]);
  assert.deepEqual([a!.from, a!.to], [A, A + 13 * MIN]);
});
