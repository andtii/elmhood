import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GO_AFTER, GO_TOLD, settleGo, type GoKept } from './trainGo.ts';
import { busyAt } from './freight.ts';
import { changesAt, settleTurns, TURN_TOLD, turnsBack, type TurnKept } from './trainTurn.ts';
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

test('when it changes is settled, and an arrival reported after it doesn\'t take it back', () => {
  const go = new Map<string, GoKept>(), kept = new Map<string, TurnKept>();
  const at = (now: number, c: TrainCall, b = back()) => { const l = [c, b]; settleGo(l, go, now); settleTurns(l, kept, now); return c.turns; };
  const due = A + 3 * MIN;
  assert.equal(at(A - 10 * MIN, came()), due);
  assert.equal(at(A - 9 * MIN, came({ arrEst: A + 2 * MIN })), due + 2 * MIN, 'it follows while there is time');
  assert.equal(at(A - 8 * MIN, came()), due);
  assert.equal(at(due - TURN_TOLD + 1000, came({ arrAct: A + MIN })), due, 'told');
  assert.equal(at(due + 40_000, came({ arrAct: A + 3 * MIN })), due, 'reported three minutes late, after it had changed');
  assert.equal(at(due + 2 * MIN, came({ arrAct: A + 4 * MIN }), back({ depEst: A + 30 * MIN })), due);
  // it is seconds from changing, and hasn't come
  const k2 = new Map<string, TurnKept>(), l = (c: TrainCall, now: number) => { const x = [c, back()]; settleGo(x, new Map(), now); settleTurns(x, k2, now); return c.turns!; };
  l(came(), A - MIN);
  const now = due - 20_000;
  assert.equal(l(came({ arrEst: A + 5 * MIN }), now), A + 8 * MIN);
});

test('freight keeps off its track until it has gone back', () => {
  const [a] = busyAt([came(), back({ go: A + 13 * MIN })]);
  assert.deepEqual([a!.from, a!.to], [A, A + 13 * MIN]);
});
